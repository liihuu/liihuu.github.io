import { paintBasketball } from './floorObjects'
import { catBed, coatPatch } from './sleepingCat'
import { paintRug, rug } from './studioFabrics'
import { keyboardKeys } from './keyboardLayout'
import { lampBase } from './taskLamp'
import { drinkSurface, objects, profile } from './studioObjects'

// Keep the surrounding TypeScript in the editor as the indicator is typed.
const prefix = `export function calc(
  data: KLineData[]
) {
  const close = data.map(
    bar => bar.close
  )
  return close.map((_, i) => {
    const ma = (n: number) => {
      if (i + 1 < n) return
      const end = i + 1
      `
const calculation = `const values = close.slice(
        end - n, end
      )
      const sum = values.reduce(
        (a, b) => a + b, 0
      )
      return sum / n
    }
    return {
`
const averages = [
  { period: 5, color: '#ffca63' },
  { period: 10, color: '#79beff' },
  { period: 20, color: '#d598ff' },
]
const edits = averages.map(({ period }) => `      ma${period}: ma(${period})`)
const editorSource = calculation + edits.join(',\n')
const closingLines = ['    }', '  })', '}']
const completedAt = edits.map((edit) => editorSource.indexOf(edit) + edit.length)
export function chartStage(count) {
  // The preview keeps its last good render until the first new series is ready.
  return completedAt.filter((end) => count >= end).length || averages.length
}
const strokes = []
let elapsed = 200
const shifted = {
  _: '-',
  '(': '9',
  ')': '0',
  '{': '[',
  '}': ']',
  ':': ';',
  '+': '=',
  '>': '.',
  '?': '/',
  '!': '1',
  '"': "'",
  ' ': '',
  '\n': 'Enter',
}
for (let index = 0; index < editorSource.length; index++) {
  const character = editorSource[index]
  // An editor inserts the next line's indentation with the Enter keystroke.
  if (character === '\n') {
    while (editorSource[index + 1] === ' ') index++
  }
  const label = shifted[character] ?? character.toUpperCase()
  const left = '12345QWERTASDFGZXCVB'.includes(label) && label !== ''
  const side = left ? -1 : 1
  const columns = left ? ['45RTFGVB', '3EDC', '2WSX'] : ['67YUHJNM', '8IK,', '9OL.']
  const column = columns.findIndex((group) => label.length === 1 && group.includes(label))
  const finger = character === ' ' ? 4 : column < 0 ? 3 : column
  const previous = strokes.at(-1)
  const variation = (strokes.length * 73 + character.charCodeAt(0) * 11) % 62
  elapsed +=
    105 + variation + (previous?.side === side ? 54 : 0) + (previous?.finger === finger ? 25 : 0)
  if (previous?.label === 'Enter') elapsed += 210
  if (character === '\n' && previous?.label === 'Enter') elapsed += 370
  strokes.push({ time: elapsed, count: index + 1, label, side, finger })
}

// Open with the first moving average in place and the next one being typed.
const startPhase = strokes.find((stroke) => stroke.count === completedAt[0]).time
export function typingFrame(time) {
  const phase = (time + startPhase) % (elapsed + 2300)
  let next = strokes.findIndex((stroke) => stroke.time > phase)
  if (next === -1) next = strokes.length
  const nearby = []
  for (let i = next - 1; i >= 0 && phase - strokes[i].time < 320; i--) nearby.unshift(strokes[i])
  for (let i = next; i < strokes.length && strokes[i].time - phase < 320; i++)
    nearby.push(strokes[i])
  return { count: strokes[next - 1]?.count ?? 0, phase, nearby }
}

const splitX = 480
const editorPaper = '#141a24'
const previewPaper = '#101722'
const muted = '#9daec2'
const ink = '#e5ecf6'
const up = '#41d6b1'
const down = '#ff7485'

function tokenColor(token) {
  if (/^(const|if|return|export|function)$/.test(token)) return '#dba2ff'
  if (/^(ma|calc|slice|reduce|map)$/.test(token)) return '#f6d68c'
  if (/^(number|KLineData)$/.test(token)) return '#55dfc2'
  if (/^\d+$/.test(token)) return '#ffac83'
  return /^\w/.test(token) ? '#9bd4ff' : '#dbe2ee'
}

function screenBrush(g) {
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const label = (value, x, y, size, color, mono = false, weight = 400) => {
    const family = mono ? 'Menlo, Consolas, monospace' : '-apple-system, BlinkMacSystemFont, sans-serif'
    g.font = weight + ' ' + size + 'px ' + family
    g.fillStyle = color
    g.fillText(value, x, y)
  }
  return { rect, label }
}

export function drawEditorCode(g, count) {
  const { rect, label } = screenBrush(g)
  const before = (prefix + editorSource.slice(0, count)).split('\n')
  const cursor = before.length - 1
  const lines = before.concat(closingLines)
  const first = Math.max(0, cursor - 9)
  const codeX = 68, lineHeight = 29
  rect(32, 81, splitX - 32, 335, editorPaper)
  rect(32, 87 + (cursor - first) * lineHeight, splitX - 32, lineHeight, '#242f40')
  for (const [row, line] of lines.slice(first, first + 11).entries()) {
    const index = first + row
    const y = 108 + row * lineHeight
    label(String(index + 1).padStart(2), 39, y, 15, index === cursor ? ink : '#748398', true)
    let x = codeX
    for (const token of line.match(/\w+|\s+|./g) ?? []) {
      label(token, x, y, 20, tokenColor(token), true)
      x += g.measureText(token).width
    }
    if (index === cursor) rect(x + 1, y - 17, 2, 21, '#f3f8ff')
  }
  rect(150, 416, splitX - 150, 24, '#1f5585')
  label(`Ln ${cursor + 1}, Col ${before.at(-1).length + 1}    TypeScript`, 230, 433, 14, ink, true)
}

export function drawScreen(g) {
  g.save()
  const { rect, label } = screenBrush(g)
  rect(0, 0, 1024, 440, '#232c3a')
  for (const [i, color] of ['#fb766e', '#f5c55f', '#79ce8c'].entries()) {
    g.fillStyle = color
    g.beginPath()
    g.arc(17 + 17 * i, 21, 5, 0, 2 * Math.PI)
    g.fill()
  }
  // Project title and source path stay visible as the code scrolls.
  for (const [x, y, h, color] of [[84, 20, 11, up], [94, 12, 14, down], [104, 9, 10, up]]) {
    rect(x - 1, y - 5, 2, h + 10, color)
    rect(x - 3, y, 6, h, color)
  }
  label('KLineChart', 120, 31, 28, '#f4f7ff', false, 700)
  label('src   ›   extension   ›   indicator', 295, 28, 18, '#b7c4d7')
  rect(0, 43, 1024, 38, '#1a2230')
  rect(0, 43, 32, 373, '#202936')
  rect(0, 45, 3, 34, '#70b4ff')
  function activityIcon(y, path, color) {
    g.save()
    g.translate(6, y)
    g.strokeStyle = color
    g.lineWidth = 1.6
    g.lineJoin = 'round'
    g.stroke(new Path2D(path))
    g.restore()
  }
  activityIcon(52, 'M3 1 H11 L15 5 V16 H3 Z M11 1 V5 H15 M6 18 H18 V7', ink)
  activityIcon(96, 'M14 7 A6 6 0 1 1 2 7 A6 6 0 1 1 14 7 M12 12 L18 18', muted)
  activityIcon(
    139,
    'M5 5 V15 M5 12 Q14 12 14 6 M7 3 A2 2 0 1 1 3 3 A2 2 0 1 1 7 3 M7 17 A2 2 0 1 1 3 17 A2 2 0 1 1 7 17 M16 4 A2 2 0 1 1 12 4 A2 2 0 1 1 16 4',
    muted,
  )
  activityIcon(
    182,
    'M2 2 H8 V8 H2 Z M2 11 H8 V17 H2 Z M11 11 H17 V17 H11 Z M10 4 L14 0 L18 4 L14 8 Z',
    muted,
  )
  rect(32, 43, 231, 38, editorPaper)
  rect(32, 43, 231, 3, '#68b5ff')
  label('TS', 46, 69, 17, '#69baff', true, 700)
  label('movingAverage.ts', 76, 69, 18, ink)
  label('×', 239, 69, 19, muted)
  label('TS', 280, 69, 16, '#69baff', true, 700)
  label('indicator.ts', 307, 69, 17, muted)
  rect(0, 416, splitX, 24, '#1f5585')
  label('⑂ main', 12, 433, 15, '#f1f7ff', true)
  rect(splitX, 43, 2, 397, '#394556')
  rect(splitX + 2, 43, 542, 38, '#1c2736')
  label('KLineChart', 497, 70, 23, ink, false, 650)
  label('Preview', 639, 69, 18, '#b3c4da')
  label('localhost:5173', 851, 68, 16, '#a8b9cb', true)
  drawChartPreview(g, averages.length)
  drawEditorCode(g, editorSource.length)
  g.restore()
}

// Use one deterministic set of 15-minute candles for price, volume and all overlays.
function makeCandles() {
  let seed = 7919
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  let price = 186.34
  return Array.from({ length: 56 }, (_, i) => {
    const open = price
    price = open + 0.12 + 0.35 * Math.sin(i * 0.22) + (random() - 0.49) * 1.65
    return {
      open,
      close: price,
      high: Math.max(open, price) + 0.14 + 0.75 * random(),
      low: Math.min(open, price) - 0.12 - 0.68 * random(),
      volume: 10 + random() * 16 + Math.abs(price - open) * 19,
    }
  })
}
const bars = makeCandles()
const closes = bars.map((bar) => bar.close)
const low = Math.floor(Math.min(...bars.map((bar) => bar.low)) / 2) * 2
const high = Math.ceil(Math.max(...bars.map((bar) => bar.high)) / 2) * 2
const maxVolume = Math.max(...bars.map((bar) => bar.volume))

export function drawChartPreview(g, stage) {
  const { rect, label } = screenBrush(g)
  const left = 495, right = 956, top = 158, bottom = 335
  const step = (right - left) / bars.length
  const py = (value) => bottom - ((value - low) / (high - low)) * (bottom - top)
  const px = (i) => left + (i + 0.5) * step
  const last = bars.at(-1)
  const marker = last.close >= last.open ? up : down
  const level = py(last.close)
  rect(splitX + 2, 81, 542, 359, previewPaper)
  label('AAPL', left, 111, 23, ink, true, 700)
  label('15m', 571, 111, 18, muted, true)
  label(last.close.toFixed(2), 626, 111, 21, marker, true)
  label('VOL  ' + last.volume.toFixed(2) + 'K', 854, 110, 16, muted, true)
  for (let i = 0; i <= 4; i++) {
    const value = low + (high - low) * i / 4
    const y = py(value)
    rect(left, y, right - left, 1, '#263447')
    if (Math.abs(y - level) > 17) label(value.toFixed(2), 963, y + 5, 15, muted, true)
  }
  for (let i = 0; i < bars.length; i += 12) {
    rect(px(i), top, 1, 405 - top, '#253244')
    label(String(8 + i / 4).padStart(2, '0') + ':00', Math.max(left, px(i) - 21), 429, 15, muted, true)
  }
  rect(left, 350, right - left, 1, '#304058')
  bars.forEach((bar, i) => {
    const color = bar.close >= bar.open ? up : down
    rect(px(i) - 0.9, py(bar.high), 1.8, py(bar.low) - py(bar.high), color)
    rect(
      px(i) - 3,
      py(Math.max(bar.open, bar.close)),
      6,
      Math.max(2, Math.abs(py(bar.open) - py(bar.close))),
      color,
    )
    const height = (bar.volume / maxVolume) * 49
    rect(px(i) - 3, 405 - height, 6, height, color + 'ad')
  })
  g.save()
  g.strokeStyle = marker
  g.lineWidth = 1
  g.globalAlpha = 0.6
  g.setLineDash([4, 4])
  g.beginPath()
  g.moveTo(left, level)
  g.lineTo(right, level)
  g.stroke()
  g.restore()
  rect(right, level - 11, 68, 22, marker)
  label(last.close.toFixed(2), right + 5, level + 5, 16, '#111a21', true, 600)
  g.save()
  g.lineWidth = 3
  g.lineJoin = 'round'
  for (const [index, { period, color }] of averages.slice(0, stage).entries()) {
    g.beginPath()
    let mean
    for (let end = period; end <= closes.length; end++) {
      const values = closes.slice(end - period, end)
      mean = values.reduce((sum, value) => sum + value, 0) / period
      g.lineTo(px(end - 1), py(mean))
    }
    g.strokeStyle = color
    g.stroke()
    label(`MA${period} ${mean.toFixed(2)}`, left + 152 * index, 139, 17, color, true)
  }
  g.restore()
}

// Bend a cross section of growth rings along each board. The same wood is
// sampled by both renderers, once at startup, with a fixed grain on reload.
function woodTexture(width, height, plankHeight, isFloor) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const brush = canvas.getContext('2d')
  const pixels = brush.createImageData(width, height)
  const [red, green, blue] = isFloor ? [211, 180, 149] : [191, 137, 92]
  let seed = isFloor ? 137 : 571
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const values = Float32Array.from({ length: 4096 }, () => 2 * random() - 1)
  function noise(t) {
    const i = Math.floor(t)
    const a = values[i & 4095]
    return a + (values[(i + 1) & 4095] - a) * (t - i)
  }
  for (let row = 0; row < height; row += plankHeight) {
    const offset = isFloor ? Math.floor(random() * width) : 0
    const ends = isFloor
      ? [1, 2].map((n) => Math.round(width * (n / 3 + (random() - 0.5) * 0.11)))
      : []
    ends.push(width)
    let start = 0
    for (const end of ends) {
      const phase = random() * 4096
      const tone = (random() - 0.5) * (isFloor ? 21 : 9)
      const tint = (random() - 0.5) * 7
      const knotX = start + (end - start) * (0.15 + random() * 0.7)
      const knotY = (random() * 2.4 - 0.7) * plankHeight
      const knotSize = 0.75 + 0.3 * noise(phase)
      const grainScale = 0.7 + 0.6 * random()
      for (let x = start; x < end; x++) {
        const drift = 4 * noise(phase + x / 140) + 0.75 * noise(phase + x / 35)
        const slope = grainScale + 0.065 * noise(phase + x / 92)
        const dx = (x - knotX) / (36 * knotSize)
        const column = (offset + x) % width
        for (let y = 0; y < plankHeight; y++) {
          const dy = (y - knotY) / (7 * knotSize)
          const knot = 1 / (1 + dx * dx + dy * dy)
          const ring = (y - 9 * knotSize * dy * knot) * slope + drift
          const bands = 10 * noise(phase + ring / 10) + 8 * noise(phase + ring / 2)
          const fibres = 7 * noise(phase + ring * 1.7 + x / 45) + 8 * (random() - 0.5)
          let shade = tone + bands + fibres - 48 * knot * knot * knot
          if (isFloor) {
            if (y === 0) shade -= 48
            else if (x === start) shade -= 32
            else if (y === 1 || x === start + 1) shade += 11
          }
          const i = 4 * ((row + y) * width + column)
          pixels.data[i] = red + shade * 0.92
          pixels.data[i + 1] = green + shade
          pixels.data[i + 2] = blue + shade + tint
          pixels.data[i + 3] = 255
        }
      }
      start = end
    }
  }
  brush.putImageData(pixels, 0, 0)
  return canvas
}

// Ambient contact on the floor is independent of camera and time of day.
// The upper left of the atlas is free because the editor has its own texture.
export const floorLight = { x: -3, z: -2.25, pixels: 128, width: 960, height: 640 }
function paintFloorLight(g) {
  const { x, z, pixels, width, height } = floorLight
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, width, height)
  // Blur the silhouettes in pixel space, keeping a tighter shadow at the contacts.
  function shade(cx, cz, w, d, blur, opacity, radius = 0.04) {
    g.save()
    g.fillStyle = 'black'
    g.globalAlpha = opacity
    // Offset the source shape outside the clip so only its soft shadow is drawn.
    g.shadowColor = 'black'
    g.shadowBlur = 2 * blur * pixels
    g.shadowOffsetX = width
    g.beginPath()
    g.roundRect(
      (cx - x - w / 2) * pixels - width,
      (cz - z - d / 2) * pixels,
      w * pixels,
      d * pixels,
      radius * pixels,
    )
    g.fill()
    g.restore()
  }
  shade(0.23, -1.06, 4.77, 1.67, 0.42, 0.37)
  shade(1.92, -1.04, 0.98, 1.55, 0.16, 0.29)
  shade(1.82, -0.98, 0.88, 1.37, 0.036, 0.56)
  for (const z of [-1.66, -0.32]) {
    shade(-1.87, z, 0.34, 0.26, 0.09, 0.3)
    shade(-1.97, z, 0.16, 0.16, 0.023, 0.58)
  }
  shade(-2.40, 0.86, 0.65, 0.55, 0.13, 0.36, 0.28)
  shade(-2.48, 0.84, 0.45, 0.45, 0.027, 0.49, 0.225)
  shade(catBed.x + 0.09, catBed.z + 0.025, 1.04, 0.85, 0.12, 0.33, 0.43)
  shade(catBed.x, catBed.z, 1.01, 0.78, 0.036, 0.58, 0.39)
  shade(-0.63, 0.73, 1.16, 1.02, 0.24, 0.32, 0.5)
  for (let i = 0; i < 5; i++) {
    const a = 2 * Math.PI * i / 5
    const x = -0.68 + 0.471 * Math.cos(a), z = 0.77 + 0.471 * Math.sin(a)
    shade(x, z, 0.16, 0.14, 0.036, 0.46, 0.07)
  }
  for (const side of [-1, 1])
    shade(-0.68 + 0.208 * side, -0.2 + side * 0.055, 0.24, 0.44, 0.04, 0.54, 0.105)
}

export function makeAtlas(portrait, coat) {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 2048
  const g = atlas.getContext('2d')
  // Static surfaces stay resident while the window texture changes.
  function region(x, y, w, h, draw) {
    g.save()
    g.translate(x, y)
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    draw()
    g.restore()
  }
  region(0, 0, floorLight.width, floorLight.height, () => paintFloorLight(g))
  // The window sky uses a separate texture, leaving this area free for the coat.
  if (coat) g.drawImage(coat, ...coatPatch)
  else {
    g.fillStyle = '#e79955'
    g.fillRect(...coatPatch)
  }
  region(...rug.patch, () => paintRug(g))
  // Wrap the grain into a gutter so mipmap filtering across a floor tile edge
  // samples the adjoining planks, including where four tiles meet.
  const floorTile = woodTexture(960, 768, 64, true)
  region(0, 660, 1024, 816, () => {
    g.translate(32, 24)
    g.fillStyle = g.createPattern(floorTile, 'repeat')
    g.fillRect(-32, -24, 1024, 816)
  })
  // The woven mat and its inset seam share the rounded top face.
  region(1080, 710, 896, 287, () => {
    g.fillStyle = '#4d5d61'
    g.fillRect(0, 0, 896, 287)
    g.strokeStyle = '#d9d7c519'
    g.lineWidth = 1
    g.beginPath()
    for (let x = -288; x < 896; x += 5) {
      g.moveTo(x, 0)
      g.lineTo(x + 287, 287)
    }
    g.stroke()
    g.strokeStyle = '#17262828'
    g.beginPath()
    for (let x = 0; x < 1184; x += 6) {
      g.moveTo(x, 0)
      g.lineTo(x - 287, 287)
    }
    g.stroke()
    g.strokeStyle = '#a4aca1'
    g.lineWidth = 1.6
    g.setLineDash([4, 4])
    g.beginPath()
    g.roundRect(6, 6, 884, 275, 23)
    g.stroke()
    g.shadowBlur = 12
    g.shadowColor = '#0a1419b0'
    g.fillStyle = '#273235'
    g.beginPath()
    g.ellipse(773, 171, 39, 43, 0, 0, Math.PI * 2)
    g.fill()
  })
  // The left edge of the tabletop is at U=0, so its gutter wraps around
  // to the far side of the atlas when the GPU samples lower mip levels.
  const desk = woodTexture(1000, 480, 120, false)
  g.save()
  g.translate(0, 1480)
  g.fillStyle = g.createPattern(desk, 'repeat')
  g.fillRect(0, -8, 1016, 504)
  g.fillRect(2032, -8, 16, 504)
  g.restore()
  region(0, 1480, 1000, 480, () => {
    const handheld = objects.handheld
    const pixelsX = 1000 / 4.64,
      pixelsZ = 480 / 1.64
    const left = (handheld.x - handheld.width / 2 + 2.2) * pixelsX
    const rear = (handheld.z - handheld.height / 2 + 1.8) * pixelsZ
    g.save()
    g.shadowColor = '#322a2288'
    g.shadowBlur = 5
    g.shadowOffsetX = 3
    g.shadowOffsetY = 2
    g.fillStyle = '#785941'
    g.beginPath()
    g.roundRect(left + 1, rear + 1, handheld.width * pixelsX - 2, handheld.height * pixelsZ - 2, 8)
    g.fill()
    g.restore()
    for (const [x, y, rx, ry] of [
      [485, 130, 150, 67],
      [((lampBase[0] + 2.2) / 4.64) * 1000, ((lampBase[2] + 1.8) / 1.64) * 480, 55, 58],
      [((drinkSurface[0] + 2.2) / 4.64) * 1000, ((drinkSurface[2] + 1.8) / 1.64) * 480, 47, 42],
      [492, 360, 307, 87],
    ]) {
      g.save()
      g.translate(x, y)
      g.scale(rx, ry)
      const shadow = g.createRadialGradient(0, 0, 0.06, 0, 0, 1)
      shadow.addColorStop(0, '#46342577')
      shadow.addColorStop(1, '#46342500')
      g.fillStyle = shadow
      g.fillRect(-1, -1, 2, 2)
      g.restore()
    }
  })
  for (const { label, width, color, atlasX, atlasY } of keyboardKeys) {
    const w = width * 48
    g.fillStyle = color
    g.fillRect(atlasX, atlasY, w, 34)
    g.fillStyle = '#39413e'
    g.font = (label.length > 2 ? '500 14px' : '500 20px') + ' system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText(label, atlasX + w / 2, atlasY + 23, w - 6)
    g.textAlign = 'start'
  }
  region(1472, 1512, 364, 224, () => {
    g.fillStyle = '#26312e'
    g.fillRect(0, 0, 364, 224)
    const lcd = g.createLinearGradient(0, 20, 40, 203)
    lcd.addColorStop(0, '#909f82')
    lcd.addColorStop(0.12, '#abb99a')
    lcd.addColorStop(1, '#b6c3a4')
    g.fillStyle = lcd
    g.fillRect(24, 20, 316, 175)
    for (let y = 31; y < 190; y += 10)
      for (let x = 32; x < 333; x += 10) {
        g.fillStyle = '#53674c0d'
        g.fillRect(x, y, 8, 8)
      }
    g.fillStyle = '#344b38'
    for (const [x, y] of [
      [7, 11],
      [8, 11],
      [9, 11],
      [10, 11],
      [10, 10],
      [10, 9],
      [10, 8],
      [11, 8],
      [12, 8],
      [13, 8],
    ]) {
      g.fillRect(32 + x * 10, 31 + y * 10, 9, 9)
    }
    g.fillRect(282, 71, 8, 8)
    const glass = g.createLinearGradient(0, 105, 364, 35)
    glass.addColorStop(0, '#eff8eb39')
    glass.addColorStop(0.37, '#eff8eb18')
    glass.addColorStop(0.4, '#eff8eb06')
    glass.addColorStop(1, '#eff8eb00')
    g.fillStyle = glass
    g.fillRect(0, 0, 364, 224)
  })
  region(1070, 1500, 340, 400, () => {
    g.fillStyle = '#ece3d3'
    g.fillRect(0, 0, 340, 400)
    if (portrait) {
      const side = Math.min(portrait.naturalWidth, portrait.naturalHeight)
      g.drawImage(
        portrait,
        (portrait.naturalWidth - side) / 2,
        (portrait.naturalHeight - side) / 2,
        side,
        side,
        20,
        20,
        300,
        300,
      )
    }
    g.fillStyle = '#413c32'
    g.textAlign = 'center'
    g.font = '600 44px Georgia, serif'
    g.fillText(profile.name, 170, portrait ? 373 : 214)
  })
  paintBasketball(g)
  return atlas
}
