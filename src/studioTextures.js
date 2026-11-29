import { paintBasketball } from './floorObjects'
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
const firstTypedCharacter = editorSource.indexOf('chart.createIndicator')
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
for (const character of editorSource.slice(firstTypedCharacter)) {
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

export function typingFrame(time) {
  const phase = time % (elapsed + 2300)
  let next = strokes.findIndex((stroke) => stroke.time > phase)
  if (next === -1) next = strokes.length
  const nearby = []
  for (let i = next - 1; i >= 0 && phase - strokes[i].time < 320; i--) nearby.unshift(strokes[i])
  for (let i = next; i < strokes.length && strokes[i].time - phase < 320; i++)
    nearby.push(strokes[i])
  return { count: firstTypedCharacter + next, phase, nearby }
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

export function drawChartPreview(g, stage, time = 0) {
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
  if (stage < 3) {
    const angle = (time * Math.PI * 2) / 1000
    g.save()
    g.lineWidth = 3
    g.lineCap = 'round'
    g.strokeStyle = '#cbd6d9'
    g.beginPath()
    g.arc(744.5, 240, 12, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = up
    g.beginPath()
    g.arc(744.5, 240, 12, angle, angle + Math.PI * 0.75)
    g.stroke()
    g.restore()
    return
  }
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
  // Wrap the grain into a gutter so mipmap filtering across a floor tile edge
  // samples the adjoining planks, including where four tiles meet.
  const floorTile = document.createElement('canvas')
  floorTile.width = 960
  floorTile.height = 768
  {
    const g = floorTile.getContext('2d')
    g.fillStyle = '#b98a64'
    g.fillRect(0, 0, 960, 768)
    for (let i = 0; i < 12; i++) {
      const y = i * 64
      g.fillStyle = ['#cfa67e', '#d9b18a', '#d3aa83', '#deba94'][i % 4]
      g.fillRect(0, y + 2, 1000, 61)
      g.fillStyle = '#b58d6b'
      for (let j = 0; j < 3; j++) g.fillRect((i % 3) * 110 + j * 370, y + 2, 2, 61)
      g.strokeStyle = '#bd946d66'
      g.lineWidth = 1
      for (let k = 0; k < 4; k++) {
        const x = (i * 131 + k * 223) % 850
        g.beginPath()
        g.moveTo(x, y + 9 + k * 13)
        g.bezierCurveTo(x + 55, y + 3 + k * 13, x + 78, y + 16 + k * 13, x + 145, y + 9 + k * 13)
        g.stroke()
      }
    }
  }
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
  })
  region(0, 1480, 1000, 480, () => {
    g.fillStyle = '#bd895f'
    g.fillRect(0, 0, 1000, 480)
    // Long, irregular grain and low contact shadows in tabletop coordinates.
    for (let i = 0; i < 185; i++) {
      const y = i * 2.65,
        x = ((i * 137) % 1160) - 230
      g.strokeStyle = i % 4 ? 'rgba(105,67,44,.11)' : 'rgba(246,201,147,.22)'
      g.lineWidth = i % 3 === 0 ? 1.25 : 0.65
      g.beginPath()
      g.moveTo(x, y)
      g.bezierCurveTo(
        x + 115,
        y - 9 * Math.sin(i * 0.11),
        x + 209,
        y + 12 * Math.cos(i * 0.12),
        x + 325 + (i % 190),
        y + 2,
      )
      g.stroke()
    }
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
