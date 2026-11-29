// Room units, with the front of the chair facing -Z.
export function buildChair({ part, tri, tube, shell }) {
  const x = -0.68,
    z = 0.77,
    tau = 2 * Math.PI
  const frame = '#39454c',
    fabric = '#63748a',
    edge = '#516176'
  const rounded = (n) => Math.sign(n) * Math.abs(n) ** 0.58

  // Sweep a rounded profile around the cushion and close its two faces.
  function upholstery(profile, point, color) {
    const rows = profile.map(([r, h]) =>
      Array.from({ length: 48 }, (_, i) => {
        const a = (tau * i) / 48
        return point(r * rounded(Math.cos(a)), r * rounded(Math.sin(a)), h)
      }),
    )
    const normals = rows.map((ring, j) =>
      ring.map((_, i) => {
        const along = rows[Math.min(j + 1, rows.length - 1)][i].map(
          (v, k) => v - rows[Math.max(0, j - 1)][i][k],
        )
        const around = ring[(i + 1) % 48].map((v, k) => v - ring[(i + 47) % 48][k])
        const n = [
          along[1] * around[2] - along[2] * around[1],
          along[2] * around[0] - along[0] * around[2],
          along[0] * around[1] - along[1] * around[0],
        ]
        const len = Math.hypot(...n) || 1
        return n.map((v) => v / len)
      }),
    )
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < 48; i++) {
        const k = (i + 1) % 48
        for (const corners of [
          [
            [j - 1, i],
            [j, i],
            [j, k],
          ],
          [
            [j - 1, i],
            [j, k],
            [j - 1, k],
          ],
        ]) {
          tri(
            corners.map(([r, c]) => rows[r][c]),
            color,
            corners.map(([r, c]) => normals[r][c]),
          )
        }
      }
    for (const j of [0, rows.length - 1]) {
      const center = point(0, 0, profile[j][1])
      for (let i = 0; i < 48; i++) {
        const k = (i + 1) % 48
        tri(j === 0 ? [center, rows[j][i], rows[j][k]] : [center, rows[j][k], rows[j][i]], color)
      }
    }
  }

  part('chairBase')
  tube([x, 0.162, z], [x, 0.41, z], 0.076, 0.065, frame)
  tube([x, 0.4, z], [x, 0.64, z], 0.043, 0.041, '#889398')
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5,
      c = Math.cos(a),
      s = Math.sin(a)
    const basePoint = (r, y, offset = 0) => [x + r * c - offset * s, y, z + r * s + offset * c]
    // Each tapered spoke ends at the swivel pin between a pair of wheels.
    const sections = [
      [0.032, 0.225, 0.059, 0.036],
      [0.145, 0.209, 0.053, 0.032],
      [0.36, 0.17, 0.038, 0.026],
      [0.471, 0.157, 0.029, 0.023],
    ]
    const rings = sections.map(([r, y, w, h]) =>
      Array.from({ length: 12 }, (_, k) => {
        const b = (tau * k) / 12
        return basePoint(r, y + h * rounded(Math.sin(b)), w * rounded(Math.cos(b)))
      }),
    )
    for (let j = 1; j < rings.length; j++)
      for (let k = 0; k < 12; k++) {
        const n = (k + 1) % 12
        tri([rings[j - 1][k], rings[j][k], rings[j][n]], frame)
        tri([rings[j - 1][k], rings[j][n], rings[j - 1][n]], frame)
      }
    tube(basePoint(0.471, 0.166), basePoint(0.471, 0.105), 0.026, 0.025, frame)
    for (const side of [-1, 1]) {
      tube(
        basePoint(0.471, 0.092, side * 0.008),
        basePoint(0.471, 0.092, side * 0.043),
        0.061,
        0.061,
        '#344045',
      )
      tube(
        basePoint(0.471, 0.092, side * 0.043),
        basePoint(0.471, 0.092, side * 0.046),
        0.033,
        0.03,
        '#5c686c',
      )
    }
  }

  part('chair')
  shell(
    x,
    z,
    [
      [0.595, 0.24, 0.29, 0.065],
      [0.627, 0.32, 0.38, 0.08],
      [0.671, 0.35, 0.42, 0.085],
    ],
    frame,
  )
  const seat = (u, v, h) => [
    x + 0.47 * u,
    0.735 + h + 0.017 * u * u - 0.015 * Math.max(0, -v) ** 3,
    z - 0.035 + 0.395 * v,
  ]
  upholstery(
    [
      [0.18, -0.072],
      [0.87, -0.07],
      [0.95, -0.052],
      [0.98, -0.026],
    ],
    seat,
    frame,
  )
  upholstery(
    [
      [0.94, -0.038],
      [0.99, -0.018],
      [1, 0.014],
      [0.983, 0.047],
      [0.94, 0.068],
      [0.83, 0.077],
      [0.58, 0.077],
      [0.25, 0.073],
    ],
    seat,
    fabric,
  )

  // The lumbar pad sits forward of the upper back. Both mount on the rear fork.
  function backPad(y, width, height, depth, color) {
    const back = (u, v, h) => [
      x + width * u * (1 + 0.044 * v),
      y - height * v,
      z + depth - 0.082 * u * u - 0.048 * v + h,
    ]
    upholstery(
      [
        [0.18, -0.053],
        [0.79, -0.054],
        [0.94, -0.043],
        [1, -0.018],
        [1, 0.012],
        [0.96, 0.033],
        [0.83, 0.04],
        [0.47, 0.041],
        [0.18, 0.041],
      ],
      back,
      color,
    )
  }
  backPad(1.067, 0.325, 0.095, 0.283, edge)
  backPad(1.342, 0.398, 0.194, 0.34, fabric)
  tube([x, 0.641, z + 0.11], [x, 0.79, z + 0.31], 0.053, 0.048, frame)
  tube([x, 0.78, z + 0.305], [x, 1.09, z + 0.34], 0.048, 0.044, frame)
  for (const side of [-1, 1]) {
    tube([x, 1.071, z + 0.34], [x + side * 0.203, 1.283, z + 0.354], 0.04, 0.029, frame)
    tube(
      [x + side * 0.203, 1.283, z + 0.351],
      [x + side * 0.203, 1.283, z + 0.367],
      0.046,
      0.043,
      '#48565e',
    )
    tube(
      [x + side * 0.33, 0.679, z + 0.036],
      [x + side * 0.418, 0.805, z + 0.056],
      0.034,
      0.03,
      frame,
    )
    tube(
      [x + side * 0.418, 0.794, z + 0.056],
      [x + side * 0.423, 1.038, z + 0.028],
      0.03,
      0.025,
      frame,
    )
    shell(
      x + side * 0.423,
      z - 0.052,
      [
        [1.022, 0.089, 0.293, 0.038],
        [1.038, 0.109, 0.336, 0.047],
        [1.063, 0.111, 0.343, 0.048],
        [1.075, 0.095, 0.321, 0.043],
      ],
      '#4a555f',
    )
  }
}
