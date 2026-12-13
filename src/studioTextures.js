import { paintBasketball } from './floorObjects'
import { catBed } from './sleepingCat'
import { paintRug, rug } from './studioFabrics'
import { keyboardKeys } from './keyboardLayout'
import { lampBase } from './taskLamp'
import { drinkSurface, objects, profile } from './studioObjects'

const setup = `import { init } from 'klinecharts'
import candles from './candles.json'

const host = document.getElementById(
  'chart'
)
const ticker = host?.dataset.ticker
if (!ticker) throw Error('Missing ticker')

const chart = init('chart')
if (!chart) throw Error('Missing chart')`

const chartSteps = [
  `chart.setSymbol({
  ticker,
  pricePrecision: 2,
  volumePrecision: 3
})`,
  `chart.setPeriod({
  type: 'minute', span: 15
})`,
  `chart.setDataLoader({
  getBars: ({ callback }) => {
    callback(candles, false)
  }
})`,
  `chart.createIndicator({
  name: 'MA', calcParams: [5],
  paneId: 'candle_pane'
}, true)`,
  "chart.createIndicator('VOL')",
]
const editorSource = [setup, ...chartSteps].join('\n\n')
const completedAt = chartSteps.map((step) => editorSource.indexOf(step) + step.length)
export function chartStage(count) {
  return completedAt.filter((end) => count >= end).length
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
  '>': '.',
  '?': '/',
  '!': '1',
  '"': "'",
  ' ': '',
  '\n': 'Enter',
}
for (const character of editorSource) {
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
  strokes.push({ time: elapsed, label, side, finger })
}

// Open on the indicator edit, with data already on screen. On subsequent
// edits the preview keeps the last successful frame until new bars arrive.
const startPhase = strokes[completedAt[3] - 1].time
export function typingFrame(time) {
  const phase = (time + startPhase) % (elapsed + 2300)
  let next = strokes.findIndex((stroke) => stroke.time > phase)
  if (next === -1) next = strokes.length
  const nearby = []
  for (let i = next - 1; i >= 0 && phase - strokes[i].time < 320; i--) nearby.unshift(strokes[i])
  for (let i = next; i < strokes.length && strokes[i].time - phase < 320; i++)
    nearby.push(strokes[i])
  return { count: next, phase, nearby }
}

function screenBrush(g) {
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const label = (value, x, y, size, color, mono = false) => {
    g.font =
      size +
      'px ' +
      (mono ? 'Menlo, Consolas, monospace' : '-apple-system, BlinkMacSystemFont, sans-serif')
    g.fillStyle = color
    g.fillText(value, x, y)
  }
  return { rect, label }
}

export function drawEditorCode(g, count) {
  const { rect, label } = screenBrush(g)
  const lines = editorSource.slice(0, count).split('\n')
  // Wrap at token boundaries so the larger type fits beside the live chart.
  const rows = []
  const codeFont = '400 20px Menlo, Consolas, monospace'
  const codeX = 67,
    lineHeight = 28
  g.font = codeFont
  for (const [index, line] of lines.entries()) {
    let row = { number: index + 1, tokens: [], width: 0 }
    rows.push(row)
    for (const token of line.match(/'[^']*'?|\w+|[^\w']/g) || []) {
      const width = g.measureText(token).width
      if (row.width + width > 465 - codeX - 8 && row.tokens.length) {
        row = { number: null, tokens: [], width: 0 }
        rows.push(row)
      }
      row.tokens.push({ token, width })
      row.width += width
    }
  }
  const visible = rows.slice(-11)
  rect(29, 85, 436, 333, '#171c21')
  rect(29, 85 + (visible.length - 1) * lineHeight, 436, lineHeight, '#252c32')
  visible.forEach(({ number, tokens }, row) => {
    const y = 106 + row * lineHeight
    if (number) label(String(number), 35, y, 14, '#9da9b0', true)
    g.font = codeFont
    let x = codeX
    for (const { token, width } of tokens) {
      const color = token.startsWith("'")
        ? '#e0aa8e'
        : /^(import|from|const|if|throw|true|false)$/.test(token)
          ? '#dfaad9'
          : /^(init|Error|setSymbol|setPeriod|setDataLoader|callback|createIndicator)$/.test(token)
            ? '#ece5ad'
            : /^\d+$/.test(token)
              ? '#c8deb8'
              : '#b2dfff'
      g.fillStyle = color
      g.fillText(token, x, y)
      x += width
    }
    if (row === visible.length - 1) rect(x + 1, y - 17, 2, 20, '#eeeeee')
  })

  rect(190, 418, 275, 22, '#007acc')
  label(
    'Ln ' + lines.length + ', Col ' + (lines.at(-1).length + 1) + '    UTF-8    TypeScript',
    208,
    433,
    11,
    '#ffffff',
    true,
  )
}

export function drawScreen(g) {
  g.save()
  const { rect, label } = screenBrush(g)
  rect(0, 0, 1024, 440, '#20252e')
  rect(0, 0, 1024, 30, '#333943')
  for (const [i, color] of ['#f07872', '#ecc16c', '#89bd8c'].entries()) {
    g.fillStyle = color
    g.beginPath()
    g.arc(15 + 15 * i, 15, 4, 0, 2 * Math.PI)
    g.fill()
  }
  g.textAlign = 'center'
  label('chart.ts — KLineChart', 512, 20, 13, '#d7dce1')
  g.textAlign = 'left'
  // The left split uses the compact layout of VS Code's Dark+ theme.
  rect(0, 31, 465, 387, '#1e1e1e')
  rect(0, 31, 29, 387, '#333333')
  rect(0, 33, 2, 29, '#ffffff')
  function activityIcon(y, path, color) {
    g.save()
    g.translate(5, y)
    g.strokeStyle = color
    g.lineWidth = 1.4
    g.lineJoin = 'round'
    g.stroke(new Path2D(path))
    g.restore()
  }
  activityIcon(39, 'M3 1 H11 L15 5 V16 H3 Z M11 1 V5 H15 M6 18 H18 V7', '#ffffff')
  activityIcon(76, 'M14 7 A6 6 0 1 1 2 7 A6 6 0 1 1 14 7 M12 12 L18 18', '#b0b0b0')
  activityIcon(
    114,
    'M5 5 V15 M5 12 Q14 12 14 6 M7 3 A2 2 0 1 1 3 3 A2 2 0 1 1 7 3 M7 17 A2 2 0 1 1 3 17 A2 2 0 1 1 7 17 M16 4 A2 2 0 1 1 12 4 A2 2 0 1 1 16 4',
    '#b0b0b0',
  )
  activityIcon(
    151,
    'M2 2 H8 V8 H2 Z M2 11 H8 V17 H2 Z M11 11 H17 V17 H11 Z M10 4 L14 0 L18 4 L14 8 Z',
    '#b0b0b0',
  )
  rect(29, 31, 436, 28, '#252526')
  rect(29, 31, 107, 28, '#171c21')
  rect(29, 31, 107, 2, '#3794ff')
  label('TS', 40, 50, 12, '#55b6ed', true)
  label('chart.ts', 62, 50, 13, '#eeeeee')
  label('×', 120, 50, 14, '#bbbbbb')
  label('src  ›  chart.ts', 40, 77, 11, '#b2b2b2')
  drawChartPreview(g, chartSteps.length)
  rect(0, 418, 1024, 22, '#303b48')
  rect(0, 418, 465, 22, '#007acc')
  label('⑂ main', 10, 433, 12, '#ffffff', true)
  drawEditorCode(g, editorSource.length)
  g.restore()
}

export function drawChartPreview(g, stage) {
  const { rect, label } = screenBrush(g)
  const up = '#68d9bb',
    down = '#f28f96',
    ink = '#e2e9ef',
    muted = '#b6c3ce'
  const maColor = '#f0c675'
  rect(465, 31, 559, 387, '#17202b')
  rect(465, 31, 559, 31, '#2b333d')
  label('本地预览   /   localhost:5173', 481, 52, 13, ink)
  if (stage >= 2) label('DEMO   ·   15 分钟', 481, 84, 16, ink)
  // A repeatable demo session, with OHLC, average and volume sharing the same bars.
  let seed = 7919
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const bars = []
  let price = 186.34
  for (let i = 0; i < 60; i++) {
    const open = price
    price = open + 0.12 + 0.35 * Math.sin(i * 0.22) + (random() - 0.49) * 1.65
    bars.push({
      open,
      close: price,
      high: Math.max(open, price) + 0.14 + 0.75 * random(),
      low: Math.min(open, price) - 0.12 - 0.68 * random(),
      volume: 10 + random() * 16 + Math.abs(price - open) * 19,
    })
  }
  const left = 481,
    right = 961,
    top = stage >= 4 ? 135 : 115,
    bottom = stage === 5 ? 311 : 380,
    step = (right - left) / bars.length
  const low = Math.floor(Math.min(...bars.map((b) => b.low)) / 2) * 2
  const high = Math.ceil(Math.max(...bars.map((b) => b.high)) / 2) * 2
  const py = (value) => bottom - ((value - low) / (high - low)) * (bottom - top)
  const px = (i) => left + (i + 0.5) * step
  const last = bars.at(-1)
  label(
    ['O', 'H', 'L', 'C']
      .map((key, i) => key + ' ' + [last.open, last.high, last.low, last.close][i].toFixed(2))
      .join('   '),
    481,
    105,
    11,
    muted,
    true,
  )
  for (let i = 0; i <= 4; i++) {
    const value = low + ((high - low) * i) / 4
    rect(left, py(value), right - left, 1, '#303b48')
    label(value.toFixed(2), 964, py(value) + 5, 14, muted, true)
  }
  for (let i = 0; i < bars.length; i += 12) {
    rect(px(i), top, 1, 385 - top, '#283440')
    label(
      String(8 + i / 4).padStart(2, '0') + ':00',
      Math.max(left, px(i) - 15),
      405,
      14,
      muted,
      true,
    )
  }
  const maxVolume = Math.max(...bars.map((b) => b.volume))
  bars.forEach((bar, i) => {
    const color = bar.close >= bar.open ? up : down
    rect(px(i) - 1, py(bar.high), 2, py(bar.low) - py(bar.high), color)
    rect(
      px(i) - 3,
      Math.round(py(Math.max(bar.open, bar.close))),
      6,
      Math.max(2, Math.abs(py(bar.open) - py(bar.close))),
      color,
    )
    const height = (bar.volume / maxVolume) * 40
    if (stage === 5) rect(px(i) - 3, 385 - height, 6, height, color)
  })
  const marker = last.close >= last.open ? up : down
  const level = py(last.close)
  g.save()
  g.strokeStyle = marker
  g.lineWidth = 1
  g.globalAlpha = 0.55
  g.setLineDash([3, 4])
  g.beginPath()
  g.moveTo(left, level)
  g.lineTo(right, level)
  g.stroke()
  g.restore()
  rect(right, level - 8, 62, 16, marker)
  label(last.close.toFixed(2), right + 5, level + 4, 12, '#111a21', true)
  if (stage < 4) return
  g.beginPath()
  for (let i = 4; i < bars.length; i++) {
    const average = bars.slice(i - 4, i + 1).reduce((sum, b) => sum + b.close, 0) / 5
    if (i === 4) g.moveTo(px(i), py(average))
    else g.lineTo(px(i), py(average))
  }
  g.save()
  g.strokeStyle = maColor
  g.lineWidth = 2.6
  g.lineJoin = 'round'
  g.stroke()
  g.restore()
  label('MA5', left, 121, 11, maColor, true)
  if (stage < 5) return
  rect(468, 322, 556, 1, '#374451')
  label('VOL', left, 339, 11, muted, true)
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

export function makeAtlas(portrait) {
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
  // A small landscape print above the lamp. Each ridge recedes into the haze.
  region(1090, 1014, 316, 228, () => {
    const sky = g.createLinearGradient(0, 0, 0, 190)
    sky.addColorStop(0, '#e4d6be')
    sky.addColorStop(0.7, '#ffe3b5')
    sky.addColorStop(1, '#a5bbae')
    g.fillStyle = sky
    g.fillRect(0, 0, 316, 228)
    g.fillStyle = '#d9643d'
    g.beginPath()
    g.arc(214, 68, 33, 0, 2 * Math.PI)
    g.fill()
    for (const [i, color] of ['#b6b9a4', '#8baba2', '#5d8983', '#365f60', '#1c4144'].entries()) {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(0, 228)
      for (let x = 0; x <= 316; x++) {
        const ridge = 22 * Math.sin(x * 0.021 + i * 1.3) + 8 * Math.cos(x * 0.052 + i)
        const detail = 3 * Math.sin(x * 0.14 + i) + Math.sin(x * 0.76)
        g.lineTo(x, 98 + i * 23 + ridge + detail)
      }
      g.lineTo(316, 228)
      g.fill()
    }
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
