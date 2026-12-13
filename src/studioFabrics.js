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

  // Both linen panels gather at a tie. Their free hems fan out just past the sill.
  part('curtain')
  for (const side of [-1, 1]) {
    const edge = side === 1 ? 1.3 : -1.46
    const folds = 4
    function point(u, v) {
      const gather = Math.exp(-(((v - 0.668) / 0.215) ** 2))
      const phase = (u * folds + 0.055 * Math.sin(9 * u + 4 * v) * v) * Math.PI * 2
      const ripple = Math.cos(phase) + 0.16 * Math.sin(phase * 2)
      const width = 0.67 - 0.405 * gather + 0.07 * v
      const fall = 0.024 * Math.sin(phase + 1.1) + 0.028 * u
      const z = edge + side * ((u - 0.5) * width + 0.033 + 0.24 * gather + (side > 0 ? 0.17 : 0))
      const x = railX + (0.058 - 0.035 * gather) * ripple + 0.06 * Math.sin(Math.PI * v) + 0.035 * v
      return [x, 3.332 - v * (2.57 + fall), z]
    }
    for (let i = 0; i <= folds; i++) {
      const [x, y, z] = point(i / folds, 0)
      tube([railX, railY + 0.02, z], [x, y - 0.055, z], 0.019, 0.017, brass)
    }
    const rows = [0, 0.023, 0.031, 0.09, 0.19, 0.33, 0.45, 0.53, 0.59, 0.645,
      0.651, 0.683, 0.689, 0.735, 0.79, 0.85, 0.93, 0.973, 0.98, 1]
    let previous
    for (const v of rows) {
      const row = Array.from({ length: 65 }, (_, i) => {
        const u = i / 64
        const p = point(u, v)
        const left = point(u - 0.001, v), right = point(u + 0.001, v)
        const dx = right[0] - left[0], dz = right[2] - left[2]
        const len = Math.hypot(dx, dz)
        return { p, n: [side * dz / len, 0, -side * dx / len] }
      })
      const trim = v === 0.651 || v === 0.689 || v === 0.031 || v === 0.98
      const color = trim ? '#bf9a6a' : v === 0.683 ? '#9d754d' : '#fae7c6'
      if (previous) {
        for (let i = 1; i < row.length; i++) {
          const a = previous[i - 1], b = previous[i], c = row[i], d = row[i - 1]
          tri([a.p, b.p, c.p], color, [a.n, b.n, c.n])
          tri([a.p, c.p, d.p], color, [a.n, c.n, d.n])
        }
      }
      previous = row
    }
  }
}
