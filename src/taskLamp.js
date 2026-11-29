// All lamp dimensions and the light source are expressed in room coordinates.
export const lampBase = [-1.99, 1.296, -0.86]
export const lampSwitch = {
  x: lampBase[0],
  y: lampBase[1] + 0.078,
  z: lampBase[2] + 0.137,
  width: 0.17,
  height: 0.14,
}
const crown = [-1.8172, 2.34841964, -0.9548]
const tiltFromVertical = (32 * Math.PI) / 180
const heading = Math.atan2(2, 3)
export const lampAxis = [
  Math.sin(tiltFromVertical) * Math.cos(heading),
  -Math.cos(tiltFromVertical),
  Math.sin(tiltFromVertical) * Math.sin(heading),
]
export const lampLight = crown.map((n, i) => n + 0.27 * lampAxis[i])
export const diffuserRadius = 0.145

export function buildTaskLamp({ tri, tube, part }) {
  const enamel = '#40685e',
    rim = '#759487',
    brass = '#b48e60',
    metal = '#455653'
  const along = (p, d, t) => p.map((n, k) => n + d[k] * t)
  // Revolve a cross-section around the fixture axis. The profile folds back
  // inside the rim to form a hollow reflector with a recessed diffuser.
  function turn(origin, axis, profile) {
    const uLength = Math.hypot(axis[0], axis[1])
    const u = [-axis[1] / uLength, axis[0] / uLength, 0]
    const v = [-axis[2] * u[1], axis[2] * u[0], uLength]
    const sides = 40
    for (let j = 1; j < profile.length; j++) {
      const [bottom, r0] = profile[j - 1],
        [top, r1, color] = profile[j]
      const dz = top - bottom,
        dr = r1 - r0,
        length = Math.hypot(dz, dr)
      function vertex(i, z, r) {
        const a = (i * 2 * Math.PI) / sides
        const radial = u.map((n, k) => n * Math.cos(a) + v[k] * Math.sin(a))
        return [
          along(along(origin, axis, z), radial, r),
          radial.map((n, k) => (n * dz - axis[k] * dr) / length),
        ]
      }
      let a = vertex(0, bottom, r0),
        b = vertex(0, top, r1)
      for (let i = 1; i <= sides; i++) {
        const c = vertex(i, bottom, r0),
          d = vertex(i, top, r1)
        for (const face of [
          [a, c, b],
          [b, c, d],
        ]) {
          tri(
            face.map((p) => p[0]),
            color,
            face.map((p) => p[1]),
          )
        }
        a = c
        b = d
      }
    }
  }
  turn(
    lampBase,
    [0, 1, 0],
    [
      [0, 0.186],
      [0.012, 0.203, '#303c39'],
      [0.025, 0.205, metal],
      [0.05, 0.198, enamel],
      [0.068, 0.171, rim],
      [0.076, 0.104, enamel],
      [0.078, 0, enamel],
    ],
  )
  const first = [-1.99, 1.465, -0.86],
    elbow = [-2.13, 1.89, -1.01]
  tube(along(lampBase, [0, 1, 0], 0.078), first, 0.06, 0.049, metal)
  // Paired arms straddle each pivot, with a small brass retaining cap.
  for (const side of [-1, 1]) {
    const offset = [0, 0, 0.045 * side]
    const shift = (p) => along(p, offset, 1)
    tube(shift(first), shift(elbow), 0.022, 0.022, enamel)
    tube(shift(elbow), shift(crown), 0.019, 0.019, enamel)
  }
  for (const joint of [first, elbow, crown]) {
    const pin = (t) => along(joint, [0, 0, 1], t)
    tube(pin(-0.071), pin(0.071), 0.048, 0.048, metal)
    tube(pin(0.071), pin(0.079), 0.034, 0.031, brass)
    tube(pin(0.079), pin(0.081), 0.014, 0.014, '#665748')
  }
  turn(lampLight, lampAxis, [
    [-0.28, 0],
    [-0.28, 0.053, metal],
    [-0.225, 0.061, metal],
    [-0.212, 0.082, brass],
    [-0.198, 0.086, enamel],
    [-0.176, 0.094, rim],
    [-0.139, 0.117, enamel],
    [-0.091, 0.148, enamel],
    [-0.036, 0.17, enamel],
    [0.012, 0.178, enamel],
    [0.021, 0.177, rim],
    [0.025, 0.169, brass],
    [0.019, 0.162, '#ede1c4'],
    [0, diffuserRadius, '#e5d7b9'],
    [0, 0, '#fff0c8'],
  ])

  // Align the bezel to the sloping enamel shoulder. Only the inner cap travels.
  const { x, y, z } = lampSwitch
  const axis = [0, 0.993, 0.118]
  turn([x, y, z], axis, [
    [-0.011, 0.033],
    [-0.005, 0.038, metal],
    [-0.002, 0.036, '#33413b'],
    [-0.002, 0.03, metal],
    [-0.006, 0.029, '#303c39'],
  ])
  part('lampSwitch')
  turn([x, y, z], axis, [
    [-0.008, 0.028],
    [0.0005, 0.028, brass],
    [0.002, 0.0265, '#ffe3a2'],
    [0.003, 0.022, '#ffcc68'],
    [0.003, 0, '#ffcc68'],
  ])
}
