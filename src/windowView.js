// The exterior is wider than the opening so each plane can shift on orbit.
const width = 940,
  height = 640,
  margin = 64
function surface(padded = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width + (padded ? 2 * margin : 0)
  canvas.height = height
  return canvas
}

function cloudLayer() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = 185
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(width, canvas.height)
  // Each ellipse describes a bank of vapour in the cloud's local coordinates.
  const clouds = [
    {
      x: 95,
      y: 67,
      opacity: 0.9,
      banks: [
        [-39, 2, 30, 9],
        [-18, -5, 29, 17],
        [7, -11, 28, 24],
        [32, -1, 23, 13],
        [55, 4, 25, 6],
      ],
    },
    {
      x: 289,
      y: 133,
      opacity: 0.58,
      banks: [
        [-25, 1, 28, 5],
        [-4, -3, 25, 10],
        [22, 0, 24, 7],
        [45, 2, 16, 3],
      ],
    },
    {
      x: 490,
      y: 83,
      opacity: 0.96,
      banks: [
        [-56, 4, 34, 9],
        [-29, -6, 35, 21],
        [-8, -19, 29, 29],
        [20, -9, 30, 20],
        [45, -2, 23, 14],
        [66, 5, 28, 6],
      ],
    },
    {
      x: 695,
      y: 37,
      opacity: 0.62,
      banks: [
        [-21, 2, 20, 5],
        [-6, -2, 15, 10],
        [11, -5, 17, 12],
        [28, 1, 19, 6],
      ],
    },
    {
      x: 823,
      y: 143,
      opacity: 0.75,
      banks: [
        [-41, 1, 28, 6],
        [-17, -4, 30, 13],
        [8, -6, 23, 15],
        [31, 1, 26, 8],
        [59, 3, 14, 3],
      ],
    },
  ]
  for (const { x, y, opacity, banks } of clouds) {
    for (let row = Math.max(0, y - 55); row < Math.min(canvas.height, y + 26); row++) {
      for (let col = x - 105; col < x + 105; col++) {
        const dx = col - x,
          dy = row - y
        // Warp the outline at two scales to break up the smooth elliptical edges.
        const u = dx + 2.8 * Math.sin(row * 0.32 + col * 0.09)
        const v =
          dy + 2.2 * Math.sin(col * 0.24 + row * 0.13) + 0.9 * Math.sin(col * 0.57 - row * 0.31)
        let density = 0,
          light = 0
        for (const [cx, cy, rx, ry] of banks) {
          const nx = (u - cx) / rx,
            ny = (v - cy) / ry
          const depth = Math.max(0, 1 - nx * nx - ny * ny)
          density += depth
          light = Math.max(light, depth * (0.66 - 0.25 * nx - 0.58 * ny))
        }
        if (!density || col < 0 || col >= width) continue
        const edge = Math.min(1, density * 1.8)
        const sun = Math.min(1, light * 1.35)
        const i = (row * width + col) * 4
        pixels.data[i] = 203 + 52 * sun
        pixels.data[i + 1] = 217 + 35 * sun
        pixels.data[i + 2] = 221 + 22 * sun
        pixels.data[i + 3] = 255 * opacity * edge * edge * (3 - 2 * edge)
      }
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

function starField() {
  let seed = 2981
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return Array.from({ length: 70 }, () => ({
    x: random() * (width + 2 * margin) - margin,
    y: 5 + random() * 235,
    radius: 0.7 + random() ** 2 * 1.65,
    phase: random() * Math.PI * 2,
    speed: 1 + random() * 1.6,
  }))
}

function glow(ctx, x, y, radius, center) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, center)
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
}

function district(night) {
  let seed = 7319
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const color = (day, dark) => (night ? dark : day)
  function plane(paint) {
    const canvas = surface(true),
      ctx = canvas.getContext('2d')
    ctx.translate(margin, 0)
    paint(ctx)
    return canvas
  }
  function rect(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill
    ctx.fillRect(x, y, w, h)
  }
  function polygon(ctx, points, fill) {
    ctx.fillStyle = fill
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
  }
  function canopy(ctx, x, y, r) {
    for (let i = 0; i < 125; i++) {
      const angle = random() * Math.PI * 2,
        distance = Math.sqrt(random()) * r
      const dx = Math.cos(angle) * distance,
        dy = Math.sin(angle) * distance * 0.74
      const tone = 46 - (dx + dy) * 0.25 + random() * 7
      ctx.fillStyle = night ? 'hsl(184 19% ' + tone * 0.36 + '%)' : 'hsl(108 21% ' + tone + '%)'
      ctx.beginPath()
      ctx.arc(x + dx, y + dy, 2 + r * (0.09 + random() * 0.1), 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  function building(ctx, x, y, w, floors, columns, brick) {
    const side = w * 0.16,
      floor = 34,
      h = floors * floor + 14
    const wall = brick ? color('#c88e74', '#504451') : color('#e6dbbe', '#515e70')
    rect(ctx, x, y, w, h, wall)
    polygon(
      ctx,
      [
        [x + w, y],
        [x + w + side, y - 12],
        [x + w + side, y + h - 12],
        [x + w, y + h],
      ],
      color('#a49787', '#444e61'),
    )
    polygon(
      ctx,
      [
        [x - 3, y],
        [x + side, y - 13],
        [x + w + side + 3, y - 13],
        [x + w + 2, y],
      ],
      color('#f2e7ce', '#424d61'),
    )
    rect(ctx, x - 3, y, w + 6, 4, color('#f3e9d2', '#536074'))
    const bay = (w - 12) / columns
    for (let row = 0; row < floors; row++) {
      const top = y + 10 + row * floor
      for (let col = 0; col < columns; col++) {
        const left = x + 7 + bay * col,
          glass = bay - 6
        const occupied = random(),
          curtain = random()
        let pane = color('#526a70', '#26354b')
        if (night && occupied > 0.68) {
          pane = ctx.createLinearGradient(0, top, 0, top + 19)
          pane.addColorStop(0, curtain > 0.65 ? '#ffe1ac' : '#dbc2a3')
          pane.addColorStop(1, curtain > 0.65 ? '#c79766' : '#998e89')
        }
        rect(ctx, left, top, glass, 19, pane)
        rect(ctx, left + glass * 0.5, top, 1.4, 19, wall)
        if (curtain > 0.48)
          rect(
            ctx,
            left,
            top,
            glass * 0.27,
            18,
            color('#adbbb7', occupied > 0.68 ? '#caa77d' : '#485565'),
          )
        if (col % 3 === 1) {
          rect(ctx, left - 2, top + 13, glass + 4, 7, color('#8c9e99', '#546070'))
          rect(ctx, left - 3, top + 20, glass + 6, 3, color('#efe1cb', '#88909b'))
        }
      }
      rect(ctx, x, top + 25, w, 2, color('#d3bc9e', '#566170'))
    }
  }
  const lampSpacing = 201,
    farStart = 38,
    nearStart = farStart - lampSpacing / 2
  function streetLamp(ctx, x, baseY, scale, side) {
    ctx.save()
    ctx.translate(x, baseY)
    ctx.scale(scale * side, scale)
    const pole = color('#5e7176', '#465464')
    rect(ctx, 0, -56, 3, 56, pole)
    rect(ctx, -2, -7, 7, 7, pole)
    polygon(
      ctx,
      [
        [0, -55],
        [11, -64],
        [24, -64],
        [24, -61],
        [12, -61],
        [2, -51],
      ],
      pole,
    )
    if (night) glow(ctx, 22, -60, 19, 'rgba(255,209,134,.42)')
    rect(ctx, 16, -62, 12, 3, color('#d9dcd2', '#ffdd9e'))
    ctx.restore()
  }
  function lampPool(ctx, x, y, radius) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 0.3)
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
    pool.addColorStop(0, 'rgba(255,212,141,.30)')
    pool.addColorStop(1, 'rgba(255,212,141,0)')
    rect(ctx, -radius, -radius, radius * 2, radius * 2, pool)
    ctx.restore()
  }
  const sky = plane((ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 420)
    gradient.addColorStop(0, color('#83b5ca', '#101c37'))
    gradient.addColorStop(0.7, color('#d7e3dc', '#41516f'))
    gradient.addColorStop(1, color('#f4dfbf', '#887883'))
    rect(ctx, -margin, 0, width + margin * 2, height, gradient)
  })
  const skyline = plane((ctx) => {
    for (let x = -80; x < 1020; ) {
      const w = 18 + random() * 48,
        h = 25 + random() * 105,
        y = 343 - h
      rect(ctx, x, y, w, h, color('#acbbbd', '#505e72'))
      rect(ctx, x + w * 0.72, y, w * 0.28, h, color('#9cadb0', '#45566c'))
      for (let j = 7; j < h; j += 9)
        rect(ctx, x + 4, y + j, w * 0.62, 2, color('#c6ceca', '#697589'))
      x += w - 4
    }
  })
  const blocks = plane((ctx) => {
    rect(ctx, -margin, 333, 1080, 307, color('#a1ad9a', '#475861'))
    for (let x = -64; x < 1010; ) {
      const floors = 2 + Math.floor(random() * 3),
        w = 74 + random() * 60
      building(ctx, x, 357 - floors * 31, w, floors, 4, false)
      x += w + 8 + random() * 24
    }
    for (let x = -61; x < 1020; x += 40) canopy(ctx, x, 357 + random() * 10, 24)
    building(ctx, -78, 200, 236, 6, 7, true)
    building(ctx, 202, 300, 158, 3, 5, false)
    building(ctx, 419, 273, 175, 4, 5, true)
    building(ctx, 722, 217, 254, 6, 7, false)
    rect(ctx, -margin, 414, 1068, 27, color('#c6c4b1', '#545c6a'))
    rect(ctx, -margin, 439, 1068, 89, color('#737f83', '#293544'))
    for (let x = -60; x < 1010; x += 54) {
      if (x + 24 < 420 || x > 512) rect(ctx, x, 481, 24, 2, color('#e4d9ab', '#968b70'))
    }
    for (let y = 444; y < 525; y += 11) {
      const x = 445 - (y - 444) * 0.16
      polygon(
        ctx,
        [
          [x, y],
          [x + 49, y],
          [x + 48, y + 6],
          [x - 1, y + 6],
        ],
        color('#e4e3d5', '#909699'),
      )
    }
    rect(ctx, -margin, 528, 1068, 112, color('#c3bda5', '#495263'))
    for (const y of [436, 528]) {
      rect(ctx, -margin, y, 1068, 3, color('#e1daca', '#8b9092'))
      for (let x = -60; x < 1010; x += 32) rect(ctx, x, y, 1, 3, color('#969a93', '#565f68'))
    }
    for (let x = farStart; x < width + margin; x += lampSpacing) {
      streetLamp(ctx, x, 435, 1, 1)
      if (night) lampPool(ctx, x + 22, 457, 49)
    }
    if (night) {
      for (let x = nearStart; x < width + margin; x += lampSpacing) lampPool(ctx, x - 25, 508, 56)
    }
  })
  const curbLamps = plane((ctx) => {
    for (let x = nearStart; x < width + margin; x += lampSpacing) streetLamp(ctx, x, 536, 1.15, -1)
  })
  const near = plane((ctx) => {
    for (const [x, y, r] of [
      [-22, 541, 69],
      [115, 582, 47],
      [351, 626, 56],
      [696, 588, 47],
      [922, 518, 77],
    ]) {
      rect(ctx, x - 3, y, 7, 106, color('#736850', '#454853'))
      canopy(ctx, x, y, r)
    }
    building(ctx, -83, 576, 275, 4, 7, false)
    building(ctx, 748, 559, 256, 4, 7, true)
  })
  return { sky, skyline, blocks, curbLamps, near }
}

export function createWindowSky() {
  const canvas = surface(),
    g = canvas.getContext('2d')
  const day = district(false),
    night = district(true)
  const clouds = cloudLayer(),
    stars = starField()
  const dusk = surface(),
    duskContext = dusk.getContext('2d')
  let previous = ''
  function draw(ctx, scene, dark, time, view) {
    ctx.drawImage(scene.sky, -margin + view * 5, 0)
    if (dark) {
      ctx.fillStyle = '#fff4d8'
      ctx.save()
      for (const star of stars) {
        ctx.globalAlpha =
          (1 - star.y / 360) * (0.7 + 0.3 * Math.sin(time * star.speed + star.phase))
        ctx.beginPath()
        ctx.arc(star.x + view * 5, star.y, star.radius, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    } else {
      const offset = (((time * 11 + view * 5) % width) + width) % width
      ctx.drawImage(clouds, offset - width, 0)
      ctx.drawImage(clouds, offset, 0)
    }
    ctx.drawImage(scene.skyline, -margin + view * 5, 0)
    const middle = -margin + view * 24
    ctx.drawImage(scene.blocks, middle, 0)
    // The bus and its shadow travel in the street plane, behind the near trees.
    const x = ((time * 112 + 390) % 1190) - 120 + view * 24,
      y = 458
    ctx.fillStyle = dark ? '#2b3644' : '#757f7c'
    ctx.fillRect(x + 2, y + 13, 57, 4)
    ctx.fillStyle = dark ? '#839e98' : '#eff0dd'
    ctx.fillRect(x, y, 58, 15)
    ctx.fillStyle = dark ? '#d8b68c' : '#516e77'
    for (let i = 0; i < 7; i++) ctx.fillRect(x + 4 + i * 7.4, y + 2, 6, 6)
    ctx.fillStyle = dark ? '#526f73' : '#69958c'
    ctx.fillRect(x, y + 10, 58, 4)
    ctx.fillStyle = '#37434a'
    for (const wheel of [11, 46]) {
      ctx.beginPath()
      ctx.arc(x + wheel, y + 15, 3, 0, Math.PI * 2)
      ctx.fill()
    }
    // Equal speeds in this lane keep the gaps between the cars stable.
    for (const [offset, body] of [
      [210, '#ab6859'],
      [680, '#76969e'],
    ]) {
      const front = width + 100 - ((time * 145 + offset) % 1190) + view * 24
      const top = 496
      ctx.fillStyle = dark ? '#263441' : '#677579'
      ctx.fillRect(front + 2, top + 13, 39, 4)
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.moveTo(front, top + 7)
      ctx.lineTo(front + 7, top + 6)
      ctx.lineTo(front + 14, top)
      ctx.lineTo(front + 29, top)
      ctx.lineTo(front + 35, top + 6)
      ctx.lineTo(front + 40, top + 8)
      ctx.lineTo(front + 39, top + 14)
      ctx.lineTo(front, top + 14)
      ctx.fill()
      ctx.fillStyle = dark ? '#435263' : '#b1c4c8'
      ctx.fillRect(front + 14, top + 2, 7, 4)
      ctx.fillRect(front + 23, top + 2, 6, 4)
      ctx.fillStyle = '#303a44'
      for (const wheel of [8, 32]) {
        ctx.beginPath()
        ctx.arc(front + wheel, top + 14, 3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = dark ? '#ffe5ac' : '#dedec9'
      ctx.fillRect(front, top + 9, 3, 2)
      ctx.fillStyle = '#b75148'
      ctx.fillRect(front + 37, top + 9, 3, 2)
    }
    ctx.drawImage(scene.curbLamps, middle, 0)
    ctx.drawImage(scene.near, -margin + view * 43, 0)
  }
  return {
    canvas,
    paint(phase, seconds = 0, orbit = 0) {
      const tick = Math.floor(seconds * 18),
        view = Math.round(Math.max(-1, Math.min(1, orbit)) * 100) / 100
      const key = [phase, tick, view].join('/')
      if (previous === key) return false
      previous = key
      if (phase < 1) draw(g, day, false, tick / 18, view)
      if (phase === 1) draw(g, night, true, tick / 18, view)
      else if (phase > 0) {
        draw(duskContext, night, true, tick / 18, view)
        g.globalAlpha = phase
        g.drawImage(dusk, 0, 0)
        g.globalAlpha = 1
      }
      return true
    },
  }
}
