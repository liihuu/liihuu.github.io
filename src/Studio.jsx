import { floorObjects, createFloorMotion } from './floorObjects'
import { useEffect, useRef, useState } from 'react'
import { lampSwitch } from './taskLamp'
import { clockCenter, studioModel } from './studioModel'
import {
  chartStage,
  drawChartPreview,
  drawEditorCode,
  drawScreen,
  makeAtlas,
  typingFrame,
} from './studioTextures'
import { HOME, centre, clamp, projectPoint, smoothstep } from './studioCamera'
import { gpuRenderer, softwareRenderer } from './studioRenderer'
import { catBed, createCatBreathing } from './sleepingCat'
import { createSteamPainter } from './steamPainter'
import { createTypingMotion } from './typingMotion'
import { pickPart, playContact, movePart } from './studioFeedback'
import { DeskArcade } from './DeskArcade'
import ThemeSwitcher from './ThemeSwitcher'
import { applyTheme } from './themes'
import { bookSpines, drinkSurface, objects, profile, shelfTop } from './studioObjects'
import coatUrl from './assets/tabby-coat.webp'
import qrcode from './assets/qrcode.png'

function loadVisitCounter() {
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://cdn.busuanzi.cc/busuanzi/3.6.9/busuanzi.min.js'
  document.head.append(script)
}

const interactiveFaces = [
  ...Object.entries(floorObjects),
  ['cat', { label: '摸摸熟睡的小猫', x: catBed.x, y: 0.29, z: catBed.z, width: 0.86, height: 0.45 }],
  ['handheld', objects.handheld],
  ['portrait', objects.portrait],
  ['lampSwitch', { ...lampSwitch, label: '台灯电源开关' }],
  ['monitorSwitch', objects.monitorSwitch],
  [
    'clock',
    {
      label: '敲响挂钟',
      x: clockCenter[0],
      y: clockCenter[1],
      z: clockCenter[2] + 0.05,
      width: 0.52,
      height: 0.52,
    },
  ],
  [
    'cup',
    {
      label: '轻碰咖啡杯',
      x: drinkSurface[0],
      y: 1.44,
      z: drinkSurface[2] + 0.1,
      width: 0.26,
      height: 0.26,
    },
  ],
  ['drawer', { label: '开合底层抽屉', x: 1.82, y: 0.28, z: -0.26, width: 0.76, height: 0.3 }],
  ['mouse', { label: '点击鼠标', x: 0.91, y: 1.35, z: -0.46, width: 0.22, height: 0.12 }],
  ...['哆', '来', '咪', '嗦', '啦'].map((name, i) => [
    'book' + i,
    {
      label: '弹奏书脊 · ' + name,
      ...bookSpines[i],
      y: shelfTop + bookSpines[i].height / 2,
    },
  ]),
]
export default function Studio({ initialTheme }) {
  const ref = useRef(null),
    fallback = useRef(null),
    dialog = useRef(null)
  const steam = useRef(null)
  const mood = useRef(null)
  const clockHands = useRef(null)
  const [portrait, setPortrait] = useState(undefined)
  const [coat, setCoat] = useState(undefined)
  const hitAreas = useRef({}),
    resetView = useRef(null)
  const [arcade, setArcade] = useState(false)
  const activateObject = useRef(null)
  const [theme, setTheme] = useState(initialTheme)
  const changeLighting = useRef(null)
  function handleViewReset(event) {
    resetView.current?.()
    const icon = event.currentTarget.firstElementChild
    for (const animation of icon.getAnimations()) animation.cancel()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    icon.animate(
      reduceMotion
        ? [{ opacity: 0.55 }, { opacity: 1 }]
        : [
            { transform: 'rotate(0) scale(1)' },
            { transform: 'rotate(-75deg) scale(.86)', offset: 0.32 },
            { transform: 'rotate(-365deg) scale(1.05)', offset: 0.88 },
            { transform: 'rotate(-360deg) scale(1)' },
          ],
      { duration: reduceMotion ? 160 : 460, easing: 'ease-out' },
    )
  }
  function switchScene(next) {
    applyTheme(next)
    setTheme(next)
    changeLighting.current?.(next === 'dark' ? 1 : 0)
  }
  useEffect(() => {
    if (portrait === undefined || coat === undefined) return
    const parts = []
    const canvas = ref.current,
      model = studioModel(parts),
      atlas = makeAtlas(portrait, coat)
    const gpu = gpuRenderer(canvas, model, atlas)
    const upload = (start, data) => gpu?.update(start, data)
    const floor = createFloorMotion(model, parts, upload)
    const breathe = createCatBreathing(model, parts, upload)
    const animateTyping = createTypingMotion(
      model,
      parts,
      (part) => gpu?.update(part.start, model.subarray(part.start, part.end)),
      movePart,
    )
    const target = gpu ? canvas : fallback.current
    const render = gpu ? gpu.draw : softwareRenderer(target, model, atlas)
    let loading = document.getElementById('page-loading')

    const editor = document.createElement('canvas')
    const screenScale = gpu?.screenScale ?? 1
    editor.width = 1024 * screenScale
    editor.height = 512 * screenScale
    const editorContext = editor.getContext('2d', { willReadFrequently: !gpu })
    editorContext.scale(screenScale, screenScale)
    drawScreen(editorContext)
    const paintSteam = createSteamPainter(steam.current)
    const typingStart = performance.now()
    let typingPause = 0,
      typingPausedAt = 0
    let previousCount = -1,
      previousStage = -1
    let night = document.documentElement.dataset.theme === 'dark' ? 1 : 0
    let startNight = night,
      targetNight = night,
      started = 0
    let lampPower = night
    function setLampPower(power) {
      lampPower = power
      hitAreas.current.lampSwitch.setAttribute('aria-pressed', String(Boolean(power)))
    }
    changeLighting.current = (next) => {
      setLampPower(next)
      startNight = night
      targetNight = next
      started = performance.now()
      refresh()
    }
    let { yaw, pitch } = HOME
    let drag,
      frame = 0,
      visible = true,
      lastDraw = -100,
      dirty = true
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let view,
      audio,
      screenPower = 1
    const active = new Map(),
      slideTargets = new Map()
    const ears = parts.filter((p) => p.kind === 'catEar')
    function updateClockHands() {
      const node = clockHands.current
      if (!node) return
      const now = new Date()
      const seconds = now.getSeconds() + now.getMilliseconds() / 1000
      const minutes = now.getMinutes() + seconds / 60
      const hours = (now.getHours() % 12) + minutes / 60
      node.style.setProperty('--hour-angle', hours * 30 + 'deg')
      node.style.setProperty('--minute-angle', minutes * 6 + 'deg')
      node.style.setProperty('--second-angle', seconds * 6 + 'deg')
    }
    updateClockHands()
    const clockTimer = window.setInterval(updateClockHands, 250)
    function activate(part) {
      if (!part) return
      if (part.kind === 'handheld') {
        setArcade(true)
        return
      }
      if (part.kind === 'project' || part.kind === 'lamp') return
      if (part.kind === 'chairBase') part = parts.find((p) => p.kind === 'chair')
      if (part.kind === 'portrait') {
        dialog.current.showModal()
        return
      }
      const kind = part.kind === 'windowSash' ? 'window' : part.kind
      if (kind === 'cat' || kind === 'catEar' || kind === 'catBed') {
        const now = performance.now()
        for (const ear of ears) {
          ear.base ??= model.slice(ear.start, ear.end)
          active.set(ear, { start: now, from: active.get(ear)?.value ?? 0 })
        }
        refresh()
        return
      }
      const Audio = window.AudioContext || window.webkitAudioContext
      if (Audio) {
        audio ??= new Audio()
        if (audio.state === 'suspended') audio.resume().catch(() => {})
        playContact(audio, kind, part.note)
      }
      if (kind === 'ball') floor.activate(motion.matches)
      if (kind === 'lampSwitch') {
        setLampPower(1 - lampPower)
      }
      if (kind === 'monitorSwitch') {
        screenPower = 1 - screenPower
        hitAreas.current.monitorSwitch.setAttribute('aria-pressed', String(Boolean(screenPower)))
        if (screenPower) {
          if (typingPausedAt) typingPause += performance.now() - typingPausedAt
          typingPausedAt = 0
        } else typingPausedAt = performance.now()
        mood.current?.classList.toggle('mood-indicator--angry', !screenPower)
        mood.current?.classList.toggle('mood-indicator--hidden', Boolean(screenPower))
        if (mood.current) mood.current.textContent = screenPower ? '' : '😠'
        mood.current?.setAttribute(
          'aria-label',
          screenPower ? '人物现在很开心，显示器已打开' : '人物现在很生气，显示器已关闭',
        )
      }
      if (kind === 'window') part = parts.find((p) => p.kind === 'windowSash')
      if (kind === 'pot') part = parts.find((p) => p.kind === 'leaves')
      if (
        [
          'key',
          'mouse',
          'lampSwitch',
          'drawer',
          'windowSash',
          'leaves',
          'cup',
          'chair',
          'book',
        ].includes(part.kind)
      ) {
        const prior = active.get(part)
        part.base ??= model.slice(part.start, part.end)
        const from = prior?.value ?? slideTargets.get(part) ?? 0
        const sliding = part.kind === 'drawer' || part.kind === 'windowSash'
        const to = sliding ? 1 - (slideTargets.get(part) || 0) : 0
        if (sliding) slideTargets.set(part, to)
        active.set(part, { start: performance.now(), from, to, value: from })
      }
      refresh()
    }
    activateObject.current = (key) =>
      activate(
        key === 'monitorSwitch'
          ? { kind: key }
          : parts.find((part) =>
              part.kind === 'book' ? 'book' + part.note === key : part.kind === key,
            ),
      )
    function draw(now) {
      frame = 0
      if (!visible || document.hidden) return
      if (dirty || now - lastDraw >= (gpu || active.size ? 40 : 220)) {
        const ratio = gpu ? Math.min(devicePixelRatio, 2.5) : Math.min(1, 1080 / canvas.clientWidth)
        const w = Math.round(canvas.clientWidth * ratio),
          h = Math.round(canvas.clientHeight * ratio)
        if (!w || !h) return
        if (target.width !== w || target.height !== h) {
          target.width = w
          target.height = h
        }
        // A steeper, closer view lets the desk, chair and foreground fill a tall screen.
        const portraitFraming = 1 - smoothstep(0.5, 1.1, w / h)
        const azimuth = yaw + 0.075 * portraitFraming
        const elevation = pitch + 0.225 * portraitFraming
        const a = Math.cos(azimuth),
          b = Math.sin(azimuth),
          c = Math.cos(elevation),
          d = Math.sin(elevation)
        const matrix = [a, -b * d, b * c, 0, c, d, -b, -a * d, a * c]
        const span = 6.96 - 0.4 * portraitFraming
        // Bound the visible room span even in unusually tall or wide windows.
        const size = Math.max(Math.min(w / span, h / 5.63), w / 20, h / 20)
        const floorMoved = !motion.matches && floor.step(Math.min(0.25, (now - lastDraw) / 1000))
        view = { matrix, centre, unit: size / ratio, width: w / ratio, height: h / ratio }
        if (dirty || floorMoved) {
          // Map each object face into CSS pixels using the same orthographic camera.
          const unit = size / ratio
          const [cupX, cupY] = projectPoint(view, ...drinkSurface)
          const puffScale = unit * 0.00345
          const plume = steam.current.style
          plume.width = 96 * puffScale + 'px'
          plume.height = 160 * puffScale * c + 'px'
          plume.left = cupX - 48 * puffScale + 'px'
          plume.top = cupY - 144 * puffScale * c + 'px'
          const [headX, headY] = projectPoint(view, -0.651, 1.85, 0.44)
          mood.current.style.left = headX + 'px'
          mood.current.style.top = headY - unit * 0.34 + 'px'
          const [clockX, clockY] = projectPoint(
            view,
            clockCenter[0],
            clockCenter[1],
            clockCenter[2] + 0.05,
          )
          clockHands.current.style.left = clockX + 'px'
          clockHands.current.style.top = clockY + 'px'
          clockHands.current.style.width = unit * 0.52 + 'px'
          clockHands.current.style.height = unit * 0.52 + 'px'
          clockHands.current.style.transform = `translate(-50%, -50%) matrix(${a}, ${
            b * d
          }, 0, ${c}, 0, 0)`
          for (const [key, face] of interactiveFaces) {
            const obj = floor.poses[key] ?? face
            const downY = obj.horizontal ? 0 : -1,
              downZ = obj.horizontal ? 1 : obj.rake || 0
            const node = hitAreas.current[key]
            const [left, top] = projectPoint(
              view,
              obj.x - obj.width / 2,
              obj.y - (downY * obj.height) / 2,
              obj.z - (downZ * obj.height) / 2,
            )
            node.style.width = obj.width * unit + 'px'
            node.style.height = obj.height * unit + 'px'
            node.style.transform =
              'matrix(' +
              [a, b * d, -b * downZ, -c * downY + a * d * downZ, left, top].join(',') +
              ')'
          }
        }
        // A reversal traverses only the remaining part of the same sky path.
        const duration = 3400 * Math.abs(targetNight - startNight)
        const t = duration && !motion.matches ? clamp((now - started) / duration, 0, 1) : 1
        night =
          t === 1 ? targetNight : startNight + (targetNight - startNight) * t * t * (3 - 2 * t)
        const pausedNow = typingPausedAt ? now - typingPausedAt : 0
        const typing = typingFrame(now - typingStart - typingPause - pausedNow)
        const count = motion.matches ? Infinity : typing.count
        const stage = chartStage(count)
        const chartChanged = stage !== previousStage
        const codeChanged = count !== previousCount
        if (chartChanged) drawChartPreview(editorContext, stage)
        if (codeChanged) drawEditorCode(editorContext, count)
        const changed = chartChanged || codeChanged
        previousStage = stage
        previousCount = count
        for (const [part, state] of active) {
          const t = Math.max(0, (now - state.start) / 1000)
          const mechanical = ['key', 'mouse', 'lampSwitch'].includes(part.kind)
          const duration =
            part.kind === 'windowSash'
              ? 0.65 * Math.abs(state.to - state.from)
              : mechanical
                ? 0.22
                : part.kind === 'drawer'
                  ? 0.36
                  : 1.1
          const progress = motion.matches || duration === 0 ? 1 : Math.min(t / duration, 1)
          if (part.kind === 'drawer' || part.kind === 'windowSash') {
            state.value =
              state.from + (state.to - state.from) * progress * progress * (3 - 2 * progress)
          } else if (progress === 1) {
            state.value = 0
          } else if (part.kind === 'catEar') {
            const twitch = Math.max(0, t - (part.earSide === 1 ? 0.085 : 0))
            state.value = state.from * Math.exp(-15 * t) +
              Math.sin(16 * twitch) ** 2 * Math.exp(-4.6 * twitch)
          } else if (part.kind === 'cup') {
            state.value =
              state.from * Math.exp(-16 * t) + 0.072 * Math.abs(Math.sin(16 * t)) * Math.exp(-5 * t)
          } else if (mechanical) {
            state.value = Math.sin(Math.PI * progress) ** 0.7
          } else {
            state.value = Math.sin(12 * t) * Math.exp(-3.9 * t)
          }
          if (part.kind === 'cup')
            steam.current.style.transform =
              'translateY(' + (-state.value * c * size) / ratio + 'px)'
          movePart(model, part, part.base, state.value)
          gpu?.update(part.start, model.subarray(part.start, part.end))
          if (progress === 1) active.delete(part)
        }
        const seconds = motion.matches ? 0 : (now - typingStart) / 1000
        breathe(seconds)
        animateTyping(screenPower && !motion.matches ? typing : null, active)
        render(
          matrix,
          (2 * size) / w,
          (2 * size) / h,
          night,
          changed ? editor : null,
          lampPower,
          screenPower,
          floor.poses,
          seconds,
        )
        paintSteam(motion.matches ? 0 : now / 1000)
        if (loading) {
          document.getElementById('root').inert = false
          const overlay = loading
          loading = null
          overlay.inert = true
          overlay.style.pointerEvents = 'none'
          const finishLoading = () => {
            overlay.remove()
            loadVisitCounter()
          }
          if (motion.matches) finishLoading()
          else {
            const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: 220,
              easing: 'ease-out',
              fill: 'forwards',
            })
            fade.finished.then(finishLoading, finishLoading)
          }
        }
        lastDraw = now
        dirty = false
      }
      if (!motion.matches) frame = requestAnimationFrame(draw)
    }
    function refresh() {
      dirty = true
      if (!frame) frame = requestAnimationFrame(draw)
    }
    resetView.current = () => {
      yaw = HOME.yaw
      pitch = HOME.pitch
      refresh()
    }
    const surface = canvas.parentElement
    let dragged = false
    function down(e) {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        !(e.target === canvas || e.target.closest('.object-hit'))
      )
        return
      dragged = false
      drag = [e.clientX, e.clientY, yaw, pitch]
    }
    function move(e) {
      if (!drag || !e.isPrimary) return
      if (!dragged && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5) return
      dragged = true
      if (!surface.hasPointerCapture(e.pointerId)) surface.setPointerCapture(e.pointerId)
      yaw = clamp(drag[2] + (e.clientX - drag[0]) * 0.0035, 0.13, 0.76)
      pitch = clamp(drag[3] + (e.clientY - drag[1]) * 0.003, 0.14, 0.43)
      refresh()
    }
    function release() {
      drag = null
    }
    function preventDragClick(e) {
      if (
        dragged &&
        e.detail &&
        (e.target === surface || e.target === canvas || e.target.closest('.object-hit'))
      ) {
        e.preventDefault()
        e.stopPropagation()
      } else if (e.detail && view && (e.target === canvas || e.target.closest('.object-hit'))) {
        const hit = e.target.closest('.object-hit')
        if (hit && ['monitorSwitch', 'lampSwitch'].includes(hit.dataset.objectKey)) {
          e.stopPropagation()
          activateObject.current?.(hit.dataset.objectKey)
          dragged = false
          return
        }
        const bounds = canvas.getBoundingClientRect()
        const part = pickPart(model, parts, view, e.clientX - bounds.left, e.clientY - bounds.top)
        e.stopPropagation()
        activate(part)
      }
      dragged = false
    }
    function key(e) {
      if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return
      e.preventDefault()
      if (e.key === 'Home') ({ yaw, pitch } = HOME)
      else yaw = clamp(yaw + (e.key === 'ArrowRight' ? 0.1 : -0.1), 0.13, 0.76)
      refresh()
    }
    const resize = new ResizeObserver(refresh)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      refresh()
    })
    resize.observe(canvas)
    observer.observe(canvas)
    surface.addEventListener('pointerdown', down)
    surface.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    surface.addEventListener('click', preventDragClick, true)
    canvas.addEventListener('lostpointercapture', release)
    canvas.addEventListener('keydown', key)
    motion.addEventListener('change', refresh)
    document.addEventListener('visibilitychange', refresh)
    refresh()
    return () => {
      audio?.close().catch(() => {})
      activateObject.current = null
      resetView.current = null
      changeLighting.current = null
      cancelAnimationFrame(frame)
      gpu?.dispose()
      resize.disconnect()
      observer.disconnect()
      surface.removeEventListener('pointerdown', down)
      surface.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      surface.removeEventListener('click', preventDragClick, true)
      canvas.removeEventListener('lostpointercapture', release)
      canvas.removeEventListener('keydown', key)
      motion.removeEventListener('change', refresh)
      document.removeEventListener('visibilitychange', refresh)
      window.clearInterval(clockTimer)
    }
  }, [portrait, coat])
  return (
    <main className="studio-room" aria-label="liihuu 的三维工作室">
      <img
        hidden
        src={coatUrl}
        alt=""
        onLoad={(e) => setCoat(e.currentTarget)}
        onError={() => setCoat(null)}
      />
      <canvas className="room-canvas outline" ref={fallback} aria-hidden="true" />
      <canvas
        className="room-canvas"
        ref={ref}
        tabIndex="0"
        aria-label="程序员正在开发 KLineChart，左侧编写均线指标，右侧预览 K 线图。拖动或用方向键转动视角，Home 键复位。"
      />
      <canvas
        ref={steam}
        width="64"
        height="96"
        aria-hidden="true"
        style={{ position: 'absolute', pointerEvents: 'none' }}
      />
      <div ref={clockHands} className="clock-hands" aria-label="墙上时钟，显示当前时间">
        <span className="clock-hands__hour" />
        <span className="clock-hands__minute" />
        <span className="clock-hands__second" />
        <span className="clock-hands__pin" />
      </div>
      <div
        ref={mood}
        className="mood-indicator mood-indicator--hidden"
        aria-label="人物状态正常"
        aria-live="polite"
      />
      {interactiveFaces.map(([key, obj]) => (
        <button
          key={key}
          data-object-key={key}
          className="object-hit"
          aria-label={obj.label}
          aria-pressed={
            key === 'lampSwitch' ? theme === 'dark' : key === 'monitorSwitch' ? true : undefined
          }
          aria-haspopup={['handheld', 'portrait'].includes(key) ? 'dialog' : undefined}
          style={
            ['handheld', 'monitorSwitch', 'lampSwitch', 'portrait'].includes(key)
              ? undefined
              : { pointerEvents: 'none' }
          }
          ref={(el) => {
            hitAreas.current[key] = el
          }}
          onClick={() => activateObject.current?.(key)}
        />
      ))}
      <ThemeSwitcher theme={theme} onChange={switchScene} />
      <span className="visit-count" id="busuanzi_container_site_pv" style={{ display: 'none' }}>
        累计访问 <span id="busuanzi_value_site_pv" /> 次
      </span>
      {arcade && <DeskArcade onClose={() => setArcade(false)} />}
      <div className="view-controls">
        <span className="view-hint">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4" />
          </svg>
          拖动环顾
        </span>
        <span className="view-hint">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m5 3 13 9-6 1.5L9 19Z" />
          </svg>
          点击物件探索
        </span>
        <button type="button" onClick={handleViewReset} aria-label="复位视角">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4 5v5h5M4.5 9.5A8 8 0 1 1 5 16" />
          </svg>
        </button>
      </div>
      <dialog
        ref={dialog}
        className="detail contact"
        aria-labelledby="panel-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <article>
          <button
            type="button"
            className="close"
            autoFocus
            aria-label="关闭个人名片"
            onClick={() => dialog.current.close()}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
          <div className="detail__main">
            <div className="detail__identity">
              <img
                className="avatar"
                src="/avatar.jpg"
                onLoad={(e) => setPortrait(e.currentTarget)}
                onError={() => setPortrait(null)}
                alt="liihuu 头像"
              />
              <div>
                <h2 id="panel-title">{profile.name}</h2>
                <p className="role">{profile.role}</p>
              </div>
            </div>
            <p className="bio">{profile.bio}</p>
            <p className="project-credit">
              开源项目{' '}
              <a href={profile.project} target="_blank" rel="noreferrer">
                KLineChart
              </a>{' '}
              作者
            </p>
          </div>
          <div className="detail__contact">
            <div className="contact-links">
              <a className="contact-link" href={'mailto:' + profile.email}>
                <small>邮箱</small>
                <span>{profile.email}</span>
              </a>
              <a className="contact-link" href={profile.github} target="_blank" rel="noreferrer">
                <small>GitHub</small>
                <span>{profile.github}</span>
              </a>
            </div>
            <figure>
              <img src={qrcode} width="145" height="145" alt="微信二维码" />
              <figcaption>微信扫一扫，加我聊聊</figcaption>
            </figure>
          </div>
        </article>
      </dialog>
    </main>
  )
}
