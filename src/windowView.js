import { HOME, clamp } from './studioCamera.js'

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
  canvas.height = 220
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(width, canvas.height)
  // Each ellipse describes a bank of vapour in the cloud's local coordinates.
  const clouds = [
    {
      x: 139,
      y: 82,
      opacity: 0.88,
      banks: [
        [-39, 2, 30, 9],
        [-18, -5, 29, 17],
        [7, -11, 28, 24],
        [32, -1, 23, 13],
        [55, 4, 25, 6],
      ],
    },
    {
      x: 260,
      y: 109,
      opacity: 0.53,
      banks: [
        [-25, 1, 28, 5],
        [-4, -3, 25, 10],
        [22, 0, 24, 7],
        [45, 2, 16, 3],
      ],
    },
    {
      x: 604,
      y: 124,
      opacity: 0.94,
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
      x: 479,
      y: 145,
      opacity: 0.5,
      banks: [
        [-21, 2, 20, 5],
        [-6, -2, 15, 10],
        [11, -5, 17, 12],
        [28, 1, 19, 6],
      ],
    },
    {
      x: 781,
      y: 52,
      opacity: 0.46,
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
    const stretch = opacity > 0.8 ? 1.55 : 1.9
    for (let row = Math.max(0, y - 55); row < Math.min(canvas.height, y + 26); row++) {
      for (let col = Math.max(0, x - 150); col < Math.min(width, x + 150); col++) {
        const dx = (col - x) / stretch,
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
        if (!density) continue
        const edge = Math.min(1, density * 1.35)
        const sun = Math.min(1, light * 1.35)
        const i = (row * width + col) * 4
        const alpha = 255 * opacity * edge * edge * (3 - 2 * edge)
        if (pixels.data[i + 3] > alpha) continue
        pixels.data[i] = 197 + 58 * sun
        pixels.data[i + 1] = 218 + 36 * sun
        pixels.data[i + 2] = 231 + 17 * sun
        pixels.data[i + 3] = alpha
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
    radius: 0.6 + random() ** 3 * 1.4,
    phase: random() * Math.PI * 2,
    speed: 1 + random() * 1.6,
  }))
}

function glow(ctx, x, y, radius, center) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, center)
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  ctx.restore()
}

function moonLayer() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 200
  const ctx = canvas.getContext('2d')
  glow(ctx, 100, 100, 100, 'rgba(163,212,255,.16)')
  glow(ctx, 100, 100, 41, 'rgba(217,238,255,.28)')
  const light = ctx.createLinearGradient(0, 84, 0, 116)
  light.addColorStop(0, '#fffbe0')
  light.addColorStop(1, '#deedf6')
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.arc(100, 100, 16, 0, Math.PI * 2)
  ctx.fill()
  return canvas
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
  function vertical(ctx, y, h, top, bottom) {
    const gradient = ctx.createLinearGradient(0, y, 0, y + h)
    gradient.addColorStop(0, top)
    gradient.addColorStop(1, bottom)
    return gradient
  }
  function polygon(ctx, points, fill) {
    ctx.fillStyle = fill
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
  }
  // Reuse a few full-resolution crowns across the street and foreground layers.
  function crown() {
    const canvas = document.createElement('canvas')
    canvas.width = 300
    canvas.height = 240
    const ctx = canvas.getContext('2d')
    const r = 100
    ctx.translate(150, 120)
    for (let i = 0; i < 85; i++) {
      const angle = random() * Math.PI * 2,
        distance = Math.sqrt(random()) * r
      const dx = Math.cos(angle) * distance,
        dy = Math.sin(angle) * distance * 0.74
      const light = Math.max(0, 0.44 - (dx * 0.35 + dy * 0.6) / r + random() * 0.24)
      const radius = r * (0.12 + random() * 0.17)
      ctx.fillStyle = night
        ? `hsl(192 32% ${9 + 11 * light}%)`
        : `hsl(${157 - 65 * light} 31% ${22 + 35 * light}%)`
      ctx.beginPath()
      for (let j = 0; j < 6; j++) {
        const px = dx + (random() - 0.5) * 1.4 * radius
        const py = dy + (random() - 0.5) * radius
        const leaf = radius * (0.25 + 0.37 * random())
        ctx.moveTo(px + leaf, py)
        ctx.arc(px, py, leaf, 0, 2 * Math.PI)
      }
      ctx.fill()
    }
    return canvas
  }
  const crowns = Array.from({ length: 4 }, crown)
  function canopy(ctx, x, y, r) {
    const image = crowns[Math.floor(random() * crowns.length)]
    ctx.drawImage(image, x - 1.5 * r, y - 1.2 * r, 3 * r, 2.4 * r)
  }
  function building(ctx, x, y, w, floors, columns, brick) {
    const side = w * 0.16,
      floor = 34,
      h = floors * floor + 14
    const wall = brick
      ? vertical(ctx, y, h, color('#edb194', '#534458'), color('#a37161', '#292939'))
      : vertical(ctx, y, h, color('#fff1d5', '#4d6083'), color('#b6aaa0', '#29354c'))
    rect(ctx, x, y, w, h, wall)
    polygon(
      ctx,
      [
        [x + w, y],
        [x + w + side, y - 12],
        [x + w + side, y + h - 12],
        [x + w, y + h],
      ],
      vertical(ctx, y, h, color('#a69c97', '#2c3957'), color('#656a73', '#1d2538')),
    )
    polygon(
      ctx,
      [
        [x - 3, y],
        [x + side, y - 13],
        [x + w + side + 3, y - 13],
        [x + w + 2, y],
      ],
      color('#faedd6', '#59677d'),
    )
    rect(ctx, x - 3, y, w + 6, 4, color('#ffefd6', '#69778f'))
    rect(ctx, x, y + 4, w, 5, vertical(ctx, y + 4, 5, '#27273750', '#27273700'))
    const roof = x + w * (0.22 + random() * 0.49)
    const rooftopHeight = 7 + random() * 10
    rect(ctx, roof, y - 6 - rooftopHeight, w * 0.23, rooftopHeight, color('#d4c7b6', '#3c4862'))
    rect(ctx, roof, y - 8 - rooftopHeight, w * 0.23, 2, color('#ffedd4', '#647393'))
    rect(ctx, roof + w * 0.17, y - 6 - rooftopHeight, w * 0.06, rooftopHeight, '#26324648')
    const bay = (w - 12) / columns
    for (let row = 0; row < floors; row++) {
      const top = y + 10 + row * floor
      const reflection = vertical(
        ctx,
        top,
        19,
        color('#536479', '#15233a'),
        color('#91adb6', '#314359'),
      )
      rect(ctx, x + w + side * 0.28, top - 5, side * 0.3, 15, color('#585d68', '#1d2637'))
      for (let col = 0; col < columns; col++) {
        const left = x + 7 + bay * col,
          glass = bay - 6
        const occupied = random(),
          curtain = random()
        let pane = reflection
        if (night && occupied > 0.68) {
          glow(ctx, left + glass / 2, top + 9, glass, 'rgba(255,178,95,.22)')
          pane =
            curtain > 0.45
              ? vertical(ctx, top, 19, '#fff4cb', '#e49457')
              : vertical(ctx, top, 19, '#f4d3ab', '#9e7865')
        }
        rect(ctx, left, top, glass, 19, pane)
        if (occupied < 0.4) rect(ctx, left, top, glass, 19, '#17213742')
        rect(ctx, left, top, glass, 2, '#1a1b2845')
        rect(ctx, left - 1, top + 19, glass + 2, 1.5, color('#fff2dc', '#707588'))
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
          rect(ctx, left, top + 23, glass + 3, 6, '#23304438')
          rect(ctx, left - 2, top + 13, glass + 4, 7, color('#8c9e99', '#546070'))
          rect(ctx, left - 3, top + 20, glass + 6, 3, color('#efe1cb', '#88909b'))
        }
      }
      rect(ctx, x, top + 25, w, 1.5, '#19233829')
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
    if (night) glow(ctx, 22, -60, 30, 'rgba(255,190,108,.66)')
    rect(ctx, 16, -62, 12, 3, color('#d9dcd2', '#ffdd9e'))
    ctx.restore()
  }
  function lampPool(ctx, x, y, radius) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 0.3)
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
    pool.addColorStop(0, 'rgba(255,196,123,.42)')
    pool.addColorStop(1, 'rgba(255,212,141,0)')
    rect(ctx, -radius, -radius, radius * 2, radius * 2, pool)
    ctx.restore()
  }
  const sky = plane((ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 330)
    gradient.addColorStop(0, color('#63addc', '#091633'))
    gradient.addColorStop(0.53, color('#b4d8e7', '#304d80'))
    gradient.addColorStop(0.83, color('#f0e4d0', '#856a83'))
    gradient.addColorStop(1, color('#ffdfb9', '#bd866f'))
    rect(ctx, -margin, 0, width + margin * 2, height, gradient)
    if (!night) glow(ctx, 95, 132, 470, 'rgba(255,247,213,.54)')
  })
  const skyline = plane((ctx) => {
    for (let x = -80; x < width + margin; ) {
      const w = 17 + random() * 45
      const h = 60 + random() * 99
      rect(ctx, x, 320 - h, w, h, color('#a6bcc8', '#47547a'))
      rect(ctx, x + w * 0.2, 312 - h, w * 0.6, 8, color('#a6bcc8', '#47547a'))
      x += w - 3
    }
    for (let x = -80; x < width + margin; ) {
      const w = 32 + random() * 54
      const h = 86 + random() * 131
      const y = 343 - h
      const glass = random() > 0.48
      const face = glass ? color('#89aabf', '#26375a') : color('#c0ced1', '#334268')
      rect(ctx, x + 6, y - 7, w * 0.64, 7, face)
      if (h > 171) rect(ctx, x + 12, y - 25, 1.5, 21, face)
      rect(ctx, x, y, w, h, face)
      rect(ctx, x + w * 0.72, y, w * 0.28, h, color('#7896ab', '#233353'))
      rect(ctx, x, y, 3, h, color('#e2e2d8', '#697c99'))
      for (let j = 6; j < h; j += 7) {
        rect(ctx, x + 3, y + j, w * 0.67, 2, glass ? '#d7e5ec44' : '#33456a4d')
        const lit = random()
        if (night && lit > 0.36)
          rect(ctx, x + 4 + (lit - 0.36) * w * 0.75, y + j, w * 0.14, 2, '#ffd59ca8')
      }
      x += w + 3 + random() * 20
    }
    const haze = vertical(ctx, 113, 205, '#ffffff00', color('#ffe5c99c', '#c690944d'))
    rect(ctx, -margin, 113, width + 2 * margin, 219, haze)
  })
  const blocks = plane((ctx) => {
    rect(ctx, -margin, 333, 1080, 307, color('#84968d', '#30404b'))
    for (let x = -64; x < 1010; ) {
      const floors = 2 + Math.floor(random() * 3),
        w = 74 + random() * 60
      building(ctx, x, 357 - floors * 31, w, floors, 4, false)
      x += w + 8 + random() * 24
    }
    ctx.globalCompositeOperation = 'source-atop'
    rect(ctx, -margin, 0, 1068, 415, color('#cbe2ec80', '#34406975'))
    ctx.globalCompositeOperation = 'source-over'
    for (let x = -61; x < 1020; x += 40) canopy(ctx, x, 357 + random() * 10, 24)
    building(ctx, -78, 200, 236, 6, 7, true)
    building(ctx, 202, 300, 158, 3, 5, false)
    building(ctx, 419, 273, 175, 4, 5, true)
    building(ctx, 722, 217, 254, 6, 7, false)
    const sidewalk = vertical(
      ctx,
      414,
      25,
      color('#99958c', '#353d55'),
      color('#ded8c5', '#5c6271'),
    )
    rect(ctx, -margin, 414, 1068, 26, sidewalk)
    const asphalt = vertical(
      ctx,
      439,
      89,
      color('#84878b', '#26354c'),
      color('#535e69', '#121e30'),
    )
    rect(ctx, -margin, 439, 1068, 89, asphalt)
    rect(ctx, -margin, 439, 1068, 12, vertical(ctx, 439, 12, '#16243755', '#16243700'))
    rect(ctx, -margin, 518, 1068, 10, vertical(ctx, 518, 10, '#16243700', '#16243745'))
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
    rect(ctx, -margin, 528, 1068, 112, color('#c9bba2', '#3a445b'))
    for (const y of [415, 528]) {
      for (let x = -74; x < width + margin; x += 44)
        rect(ctx, x, y, 1, y === 415 ? 22 : 112, '#39415025')
    }
    for (const x of [87, 183, 314, 401, 588, 654, 719, 877, 986]) {
      const r = 24 + random() * 19
      ctx.fillStyle = '#121c3542'
      ctx.beginPath()
      ctx.ellipse(x + 20, 426, r * 1.04, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      rect(ctx, x - 2, 380, 5, 46, color('#64574e', '#1a2232'))
      canopy(ctx, x, 387 - r * 0.4, r)
    }
    for (const y of [436, 528]) {
      rect(ctx, -margin, y, 1068, 3, color('#e1daca', '#8b9092'))
      for (let x = -60; x < 1010; x += 32) rect(ctx, x, y, 1, 3, color('#969a93', '#565f68'))
    }
    for (let x = farStart; x < width + margin; x += lampSpacing) {
      streetLamp(ctx, x, 435, 1, 1)
      if (night) lampPool(ctx, x + 22, 452, 66)
    }
    if (night) {
      for (let x = nearStart; x < width + margin; x += lampSpacing) lampPool(ctx, x - 25, 517, 76)
    }
  })
  const curbLamps = plane((ctx) => {
    for (let x = nearStart; x < width + margin; x += lampSpacing) streetLamp(ctx, x, 536, 1.15, -1)
  })
  const near = plane((ctx) => {
    for (const [x, y, r] of [
      [-14, 509, 105],
      [115, 583, 72],
      [317, 628, 91],
      [615, 627, 93],
      [766, 570, 64],
      [955, 498, 113],
    ]) {
      rect(ctx, x - 3, y, 7, 106, color('#736850', '#454853'))
      canopy(ctx, x, y, r)
    }
    building(ctx, -83, 589, 275, 4, 7, false)
    building(ctx, 748, 589, 256, 4, 7, true)
  })
  return { sky, skyline, blocks, curbLamps, near }
}

export function createWindowSky(contextOptions) {
  const canvas = surface(),
    g = canvas.getContext('2d', contextOptions)
  const day = district(false),
    night = district(true)
  const clouds = cloudLayer(),
    stars = starField(),
    moon = moonLayer()
  const dusk = surface(),
    duskContext = dusk.getContext('2d')
  let previous = ''
  function draw(ctx, scene, dark, time, view, sinPitch) {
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
      // Invert the foreshortening and shear of the 2.76 x 2.08 window plane.
      const sinYaw = clamp(Math.sin(HOME.yaw) - view, 0.1, 1)
      const stretch = (2.08 * width * Math.sqrt(1 - sinPitch ** 2)) / (2.76 * height * sinYaw)
      const shear = (Math.sqrt(1 - sinYaw ** 2) * sinPitch) / sinYaw
      ctx.save()
      ctx.transform(stretch, shear, 0, 1, 607 + view * 5, 97)
      ctx.drawImage(moon, -100, -100)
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
    if (dark) {
      glow(ctx, x + 58, y + 12, 13, 'rgba(255,231,166,.6)')
      ctx.fillStyle = '#ffebb2'
      ctx.fillRect(x + 55, y + 11, 3, 2)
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
      if (dark) {
        ctx.fillStyle = 'rgba(13,32,61,.45)'
        ctx.fill()
        glow(ctx, front, top + 10, 12, 'rgba(255,229,172,.68)')
      }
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
    paint(phase, seconds = 0, orbit = 0, sinPitch = Math.sin(HOME.pitch)) {
      const tick = Math.floor(seconds * 18),
        view = Math.round(clamp(orbit, -1, 1) * 1000) / 1000
      const key = [phase, tick, view, sinPitch].join('/')
      if (previous === key) return false
      previous = key
      if (phase < 1) draw(g, day, false, tick / 18, view, sinPitch)
      if (phase === 1) draw(g, night, true, tick / 18, view, sinPitch)
      else if (phase > 0) {
        draw(duskContext, night, true, tick / 18, view, sinPitch)
        g.globalAlpha = phase
        g.drawImage(dusk, 0, 0)
        g.globalAlpha = 1
      }
      return true
    },
  }
}
