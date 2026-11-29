import { clamp } from './studioCamera'

// Transport vapour from a patch of warm liquid. Small moving eddies stretch
// the density left by earlier frames; the upper edge fades as the air mixes.
export function createSteamPainter(canvas) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const image = ctx.createImageData(width, height)
  let density = new Float32Array(width * height),
    next = density.slice()
  const surface = Math.round(height * 0.9)
  const hash = (n) => {
    const v = Math.sin(n * 127.1 + 71.9) * 43758.5453
    return v - Math.floor(v)
  }
  let tick = 0,
    previous = null,
    remainder = 0
  function step() {
    const seconds = ++tick / 24
    const vortices = []
    const birth = Math.floor(seconds / 0.86)
    for (let n = birth - 4; n <= birth; n++) {
      const age = seconds - n * 0.86
      vortices.push({
        x: width * 0.5 + (hash(n) - 0.5) * 19 + age * 2,
        y: surface - 4 - age * (14 + 5 * hash(n + 9)),
        spin: (n % 2 === 0 ? 1 : -1) * 1.15,
        radius: 8 + age * 2,
      })
    }
    const sourceX = width * 0.5 + 4 * Math.sin(seconds * 1.1) + 2 * Math.sin(seconds * 2.3)
    for (let y = 1; y < surface; y++) {
      const h = (surface - y) / surface
      for (let x = 1; x < width - 1; x++) {
        let vx = 1.1 + 3 * h,
          vy = -16 - 7 * h
        for (const eddy of vortices) {
          const dx = x - eddy.x,
            dy = y - eddy.y
          const r2 = (dx * dx + dy * dy) / (eddy.radius * eddy.radius)
          if (r2 >= 4) continue
          const swirl = eddy.spin * (1 - r2 / 4) ** 3
          vx -= dy * swirl
          vy += dx * swirl
        }
        const px = clamp(x - vx / 24, 0, width - 1.001),
          py = clamp(y - vy / 24, 0, height - 1.001)
        const ix = Math.floor(px),
          iy = Math.floor(py),
          u = px - ix,
          v = py - iy
        const k = iy * width + ix
        const above = density[k] * (1 - u) + density[k + 1] * u
        const below = density[k + width] * (1 - u) + density[k + width + 1] * u
        let amount = (above * (1 - v) + below * v) * (0.988 - 0.025 * h)
        if (y >= surface - 4) {
          const d = (x - sourceX) / 7
          amount += 0.17 * Math.exp(-d * d) * (0.72 + 0.28 * Math.sin(seconds * 2.4 + x * 0.19))
        }
        next[y * width + x] = amount
      }
    }
    const old = density
    density = next
    next = old
  }
  for (let i = 0; i < 64; i++) step()
  return (time) => {
    if (previous !== null && time === previous) return
    remainder += previous === null ? 0 : clamp(time - previous, 0, 0.25)
    previous = time
    while (remainder >= 1 / 24) {
      step()
      remainder -= 1 / 24
    }
    for (let y = 0; y < height; y++) {
      const edge = clamp((surface - y) / 6, 0, 1) * clamp(y / 14, 0, 1)
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        const opacity = 1 - Math.exp(-density[i] * 1.9)
        image.data[4 * i] = 240
        image.data[4 * i + 1] = 238
        image.data[4 * i + 2] = 231
        image.data[4 * i + 3] = 125 * opacity * edge
      }
    }
    ctx.putImageData(image, 0, 0)
  }
}
