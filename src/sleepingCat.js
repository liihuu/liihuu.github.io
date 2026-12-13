export const catBed = { x: 2.79, z: 0.37 }

// Model in cushion coordinates. Local +Z points towards the cat's nose.
export function buildSleepingCat({ tri, oval, tube, part }) {
  const ginger = '#f2a55e'
  const stripe = '#c8753c'
  const cream = '#ffefda'
  const angle = 0.38
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  const point = (x, y, z) => [catBed.x + x * cos + z * sin, y, catBed.z - x * sin + z * cos]
  const normal = (x, y, z) => [x * cos + z * sin, y, -x * sin + z * cos]

  // Sweep a profile around the cushion, leaving a small hollow under the cat.
  const rows = [
    [0.46, 0.35, 0.03, -1],
    [0.536, 0.42, 0.047, -0.8],
    [0.565, 0.45, 0.096, 0],
    [0.564, 0.449, 0.104, 0.15],
    [0.537, 0.423, 0.151, 0.7],
    [0.477, 0.36, 0.176, 1],
    [0.406, 0.298, 0.165, 1],
    [0, 0, 0.15, 1],
  ]
  function connect(a, b, color, closed = true) {
    const count = closed ? a.length : a.length - 1
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % a.length
      tri([a[i].p, b[i].p, b[j].p], color, [a[i].n, b[i].n, b[j].n])
      tri([a[i].p, b[j].p, a[j].p], color, [a[i].n, b[j].n, a[j].n])
    }
  }
  let previous
  for (const [rx, rz, y, up] of rows) {
    const rim = Array.from({ length: 32 }, (_, i) => {
      const t = (Math.PI * 2 * i) / 32
      const x = Math.cos(t),
        z = Math.sin(t)
      const side = Math.sqrt(1 - up * up)
      return { p: point(rx * x, y, rz * z), n: normal(side * x, up, side * z) }
    })
    if (previous) connect(previous, rim, y === 0.104 ? '#c3cfac' : '#92ac92')
    previous = rim
  }

  // Taper each tabby marking along the ellipsoid, following the coat's normals.
  function tabby(center, radii, marks, width, heading) {
    oval(...center, ...radii, ginger)
    for (const [offset, end] of marks) {
      const edges = [-1, 1].map((side) =>
        Array.from({ length: 13 }, (_, i) => {
          const t = i / 12
          const bend = -0.7 + (end + 0.7) * t
          const x = offset + side * width * Math.sin(t * Math.PI) ** 0.75 + 0.05 * Math.sin(5 * t)
          const r = Math.sqrt(1 - x * x)
          const z = r * Math.sin(bend)
          const axes = [
            x * Math.cos(heading) + z * Math.sin(heading),
            r * Math.cos(bend),
            z * Math.cos(heading) - x * Math.sin(heading),
          ]
          const n = axes.map((v, k) => v / radii[k])
          const length = Math.hypot(...n)
          return {
            p: axes.map((v, k) => center[k] + (radii[k] + 0.002) * v),
            n: n.map((v) => v / length),
          }
        }),
      )
      connect(edges[0], edges[1], '#d78645', false)
    }
  }
  tabby(
    point(0.068, 0.292, -0.047),
    [0.374, 0.187, 0.278],
    [[-0.06, 0.88], [0.2, 1.1], [0.47, 0.87]],
    0.084,
    0.19,
  )
  const head = (x, y, z) => point(-0.192 + x, 0.306 + y, 0.105 + z)
  tabby(
    head(0, 0, 0),
    [0.195, 0.158, 0.182],
    [[-0.245, 0.89], [0, 1.13], [0.245, 0.89]],
    0.077,
    angle,
  )
  for (const side of [-1, 1]) {
    part('catEar', { earSide: side, pivot: head(side * 0.119, 0.087, 0) })
    const inner = head(side * 0.036, 0.104, 0.036)
    const outer = head(side * 0.178, 0.042, 0.016)
    const tip = head(side * 0.16, 0.227, -0.006)
    const back = head(side * 0.136, 0.065, -0.092)
    const front = head(side * 0.119, 0.116, 0.064)
    for (const [a, b] of [[inner, outer], [outer, tip], [tip, inner]]) {
      tri([a, b, front], ginger)
      tri([b, a, back], '#df8a4a')
    }
    tri(
      [
        head(side * 0.083, 0.112, 0.064),
        head(side * 0.161, 0.075, 0.053),
        head(side * 0.15, 0.194, 0.028),
      ],
      '#e99382',
    )
  }
  part('cat')
  for (const side of [-1, 1]) {
    oval(...head(side * 0.081, -0.114, 0.119), 0.079, 0.043, 0.088, cream)
    oval(...head(side * 0.031, -0.038, 0.164), 0.059, 0.044, 0.033, cream)
    const eyelid = (k) => {
      const x = 0.084 + k * 0.017,
        y = 0.005 + 0.003 * k * k
      return head(side * x, y, 0.184 * Math.sqrt(1 - (x / 0.195) ** 2 - (y / 0.158) ** 2))
    }
    for (let i = -2; i < 2; i++) {
      tube(eyelid(i), eyelid(i + 1), 0.0065, 0.0065, '#563a33')
    }
  }
  tri([head(-0.021, -0.016, 0.201), head(0, -0.036, 0.205), head(0.021, -0.016, 0.201)], '#b9685d')

  // Curl the banded tail around the haunch with the white tip by the paws.
  for (let i = 0; i <= 24; i++) {
    const t = -0.32 + (2.13 * i) / 24
    const radius = 0.074 - 0.014 * (i / 24)
    const rim = Array.from({ length: 10 }, (_, j) => {
      const v = (j * Math.PI) / 5
      const x = Math.cos(t) * Math.cos(v),
        y = Math.sin(v),
        z = Math.sin(t) * Math.cos(v)
      return {
        p: point(
          0.03 + 0.362 * Math.cos(t) + radius * x,
          0.225 + radius * y,
          0.293 * Math.sin(t) + radius * z,
        ),
        n: normal(x, y, z),
      }
    })
    if (i) connect(previous, rim, i > 20 ? cream : i % 6 < 2 ? stripe : ginger)
    previous = rim
  }
  oval(...point(-0.056, 0.225, 0.285), 0.06, 0.06, 0.06, cream)
}
