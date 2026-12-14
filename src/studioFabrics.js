// The narrow atlas slot above the keyboard is wide enough for the rug at
// its projected size. Keep the binding clear of adjacent mipmap samples.
export const rug = {
  x: -0.16, z: 0.57, width: 2.94, depth: 2.42, thickness: 0.016,
  patch: [1436, 1024, 564, 212],
}

export function paintRug(g) {
  const [, , w, h] = rug.patch
  g.fillStyle = '#b1b29a'
  g.fillRect(0, 0, w, h)
  g.save()
  g.scale(w / rug.width, h / rug.depth)
  const border = (inset, weight, color) => {
    g.strokeStyle = color
    g.lineWidth = weight
    g.beginPath()
    g.roundRect(inset, inset, rug.width - 2 * inset, rug.depth - 2 * inset,
      Math.max(0.015, 0.155 - inset))
    g.stroke()
  }
  border(0.031, 0.058, '#e4ccaa')
  border(0.071, 0.023, '#657d72')
  border(0.113, 0.05, '#e9d9b9')
  border(0.174, 0.06, '#798f80')
  border(0.231, 0.026, '#e5d1ad')
  border(0.269, 0.016, '#728675')
  function diamond(x, y, size, color) {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(x - size, y)
    g.lineTo(x, y - size)
    g.lineTo(x + size, y)
    g.lineTo(x, y + size)
    g.fill()
  }
  for (const side of [0.174, rug.depth - 0.174])
    for (let i = 0; i < 19; i++) diamond(0.21 + i * 0.14, side, 0.039, '#ead3ae')
  for (const side of [0.174, rug.width - 0.174])
    for (let i = 0; i < 13; i++) diamond(side, 0.37 + i * 0.14, 0.039, '#ead3ae')
  for (let row = -2; row <= 2; row++)
    for (let col = -2; col <= 2; col++) {
      const x = rug.width / 2 + col * 0.465, z = rug.depth / 2 + row * 0.36
      diamond(x, z, 0.155, '#d4cbb0')
      diamond(x, z, 0.121, '#b1b29a')
      diamond(x, z, 0.052, (row + col) % 2 ? '#8a9984' : '#c08d6e')
    }
  g.restore()

  g.fillStyle = '#fff0ce20'
  for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h)
  g.fillStyle = '#48382318'
  for (let y = 0; y < h; y += 2) g.fillRect(0, y, w, 1)
}

export function buildCurtains({ part, tube, oval, tri }) {
  const railY = 3.36
  const railX = -2.815
  const brass = '#b18a55'
  part('rod')
  tube([railX, railY, -2.01], [railX, railY, 1.94], 0.023, 0.023, '#896445')
  for (const side of [-1, 1]) {
    const end = side === 1 ? 1.94 : -2.01
    const bracket = end - side * 0.17
    tube([-2.975, railY, bracket], [railX, railY, bracket], 0.025, 0.025, brass)
    oval(railX, railY, end, 0.046, 0.046, 0.066, brass)
  }

  const top = railY - 0.061
  const length = 2.88
  const waist = 0.605
  const tieY = top - length * waist
  const tieX = railX + 0.03
  for (const side of [-1, 1]) {
    const startZ = side === 1 ? 1.4 : -1.5
    const tieZ = startZ + side * 0.31
    const folds = 4
    // Each pleat is suspended from a ring, pinched into a bundle at the
    // wall hook, then released into the heavier, uneven edge at the hem.
    function point(u, v) {
      const above = v < waist
      const t = above ? v / waist : (v - waist) / (1 - waist)
      const pinch = Math.exp(-(((v - waist) / 0.062) ** 2))
      const gather = above ? t ** 2.15 : (1 - t) ** 1.8
      const spread = (1 - gather) * (1 - 0.84 * pinch)
      const width = 0.135 + spread * (above ? 0.65 : 0.54)
      const centerZ = tieZ - side * spread * (above ? 0.31 : 0.135)
      const phase = 2 * Math.PI * (u * folds + 0.05 * spread * Math.sin(9 * u + 4 * v) * v)
      const ripple = Math.cos(phase) + 0.13 * Math.sin(phase * 2)
      const depth = 0.029 + spread * (above ? 0.036 : 0.047)
      const bow = above ? 0.105 * Math.sin(t * Math.PI) : 0.11 * Math.sin(t * 1.99)
      const x = tieX + (bow - (above ? 0.03 * (1 - t) : 0)) * (1 - pinch) + depth * ripple
      const droop = 0.024 * (1 - Math.cos(phase)) + 0.034 * (1 - u)
      const y = top - length * v - spread * droop * (above ? Math.sin(t * Math.PI) : t)
      return [x, y, centerZ + side * (u - 0.5) * width]
    }
    part('rod')
    for (let i = 0; i <= folds; i++) {
      const [x, y, z] = point(i / folds, 0)
      tube([railX, railY + 0.024, z], [x, y - 0.032, z], 0.019, 0.016, brass)
    }
    part('curtain')
    const rows = [0, 0.022, 0.027, 0.08, 0.16, 0.24, 0.32, 0.39, 0.45, 0.49,
      0.52, 0.54, 0.56, 0.58, waist, 0.63, 0.65, 0.67, 0.7, 0.75, 0.82, 0.9, 0.97, 0.976, 1]
    let previous
    for (const v of rows) {
      const row = Array.from({ length: 49 }, (_, i) => {
        const u = i / 48
        const p = point(u, v)
        const left = point(u - 0.001, v), right = point(u + 0.001, v)
        const up = point(u, v - 0.001), down = point(u, v + 0.001)
        const dx = right[0] - left[0], dz = right[2] - left[2]
        const dy = (dx * (down[2] - up[2]) - dz * (down[0] - up[0])) / (down[1] - up[1])
        const len = Math.hypot(dx, dy, dz)
        return { p, n: [side * dz / len, side * dy / len, -side * dx / len] }
      })
      const color = v === 0.027 || v === 0.976 ? '#cfb086' : '#f8e5c3'
      if (previous) {
        for (let i = 1; i < row.length; i++) {
          const a = previous[i - 1], b = previous[i], c = row[i], d = row[i - 1]
          tri([a.p, b.p, c.p], color, [a.n, b.n, c.n])
          tri([a.p, c.p, d.p], color, [a.n, c.n, d.n])
        }
      }
      previous = row
    }

    // A separate cuff wraps all the pleats, with piping along both edges.
    part('tieback')
    tube([-2.975, tieY + 0.035, tieZ], [tieX, tieY, tieZ], 0.02, 0.015, brass)
    const piping = '#e9ba72'
    let ring
    for (const [height, radius, color] of [
      [-0.065, 0.92, piping], [-0.055, 1, piping], [-0.045, 1, '#f4cd8d'],
      [0.045, 1, '#42695f'], [0.055, 1, piping], [0.065, 0.92, '#d59d55'],
    ]) {
      const next = Array.from({ length: 24 }, (_, i) => {
        const a = (i * Math.PI) / 12
        const x = Math.cos(a), z = Math.sin(a)
        const p = [tieX + 0.066 * radius * x, tieY + height - 0.019 * x + 0.016 * side * z,
          tieZ + 0.098 * radius * z]
        const len = Math.hypot(x, 0.67 * z)
        return { p, n: [x / len, 0, 0.67 * z / len] }
      })
      if (ring) {
        for (let i = 0; i < next.length; i++) {
          const j = (i + 1) % next.length
          const a = ring[i], b = ring[j], c = next[j], d = next[i]
          tri([a.p, d.p, c.p], color, [a.n, d.n, c.n])
          tri([a.p, c.p, b.p], color, [a.n, c.n, b.n])
        }
      }
      ring = next
    }
    const knot = [tieX + 0.068, tieY - 0.025, tieZ - 0.026 * side]
    oval(...knot, 0.038, 0.041, 0.039, '#d2a160')
    for (const s of [-1, 1]) {
      const z = knot[2] + s * 0.063
      const y = knot[1] - (s === side ? 0.138 : 0.206)
      const x = knot[0] + 0.067
      const bead = [x, y, z]
      tube(knot, bead, 0.012, 0.009, '#bd8d50')
      oval(...bead, 0.024, 0.026, 0.024, piping)
      tube([x, y - 0.016, z], [x + 0.022, y - 0.123, z + s * 0.024], 0.018, 0.037, '#ab7136')
    }
  }
}
