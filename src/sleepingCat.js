export const catBed = { x: 2.79, z: 0.37 }
export const coatPatch = [1032, 12, 1000, 664]

// Model in cushion coordinates. Local +Z points towards the cat's nose.
export function buildSleepingCat({ tri, part }) {
  const tau = Math.PI * 2
  const mix = (a, b, amount) => a.map((n, k) => n + (b[k] - n) * Math.min(1, Math.max(0, amount)))
  const bell = (x) => Math.exp(-x * x)
  const row = (n, sample) => Array.from({ length: n }, (_, i) => sample(i / n))
  const angle = 0.38
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  const point = (x, y, z) => [catBed.x + x * cos + z * sin, y, catBed.z - x * sin + z * cos]
  const normal = (x, y, z) => [x * cos + z * sin, y, -x * sin + z * cos]

  // Sweep a profile around the cushion, leaving a small hollow under the cat.
  part('catBed')
  const rows = [
    [0.46, 0.35, 0.03, -1],
    [0.536, 0.42, 0.047, -0.8],
    [0.565, 0.45, 0.096, 0],
    [0.564, 0.449, 0.104, 0.15],
    [0.537, 0.423, 0.151, 0.7],
    [0.477, 0.36, 0.176, 1],
    [0.428, 0.336, 0.169, 1],
    [0.36, 0.27, 0.16, 1],
    [0.29, 0.214, 0.154, 1],
    [0, 0, 0.15, 1],
  ]
  function connect(a, b, color) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      for (const [v0, v1, v2] of [[a[i], b[i], b[j]], [a[i], b[j], a[j]]]) {
        tri(
          [v0.p, v1.p, v2.p],
          color ?? [v0.rgb, v1.rgb, v2.rgb],
          [v0.n, v1.n, v2.n],
        )
      }
    }
  }
  let previous
  for (const [rx, rz, y, up] of rows) {
    const rim = row(32, (v) => {
      const t = tau * v
      const x = Math.cos(t),
        z = Math.sin(t)
      const side = Math.sqrt(1 - up * up)
      const contact = Math.hypot((x * rx - 0.017) / 0.444, (z * rz - 0.015) / 0.349)
      const rgb = mix([146, 172, 146], [62, 67, 49], 3.8 * (1.14 - contact))
      return {
        p: point(rx * x, y, rz * z),
        n: normal(side * x, up, side * z),
        rgb: rgb.map((value) => value / 255),
      }
    })
    if (previous) connect(previous, rim, y === 0.104 ? '#c3cfac' : null)
    previous = rim
  }

  // Pixel bounds within tabby-coat.webp, inset for mipmap filtering.
  const backCoat = [12, 12, 560, 446]
  const faceCoat = [598, 10, 390, 300]
  const earCoat = [596, 336, 160, 122]
  const sock = [778, 336, 210, 122]
  const brush = [12, 482, 976, 166]
  const delta = (a, b) => a.map((value, i) => value - b[i])
  const unit = (a) => {
    const length = Math.hypot(...a) || 1
    return a.map((v) => v / length)
  }

  // Each strip has a duplicate vertex at the texture seam. Sample across
  // the seam when estimating normals so the light wraps around it.
  function surface(steps, sides, patch, sample, direction, fluff) {
    const [left, top, width, height] = patch
    const rings = Array.from({ length: steps + 1 }, (_, j) =>
      Array.from({ length: sides + 1 }, (_, i) => {
        const [p, u, v] = sample(j / steps, i / sides)
        const uv = [
          (coatPatch[0] + left + width * u) / 2048,
          -(coatPatch[1] + top + height * v) / 2048,
        ]
        return { p, uv }
      }),
    )
    for (let j = 0; j <= steps; j++) {
      const rim = rings[j]
      const around = rings[Math.min(steps - 1, Math.max(1, j))]
      for (let i = 0; i <= sides; i++) {
        const a = delta(rings[Math.min(j + 1, steps)][i].p, rings[Math.max(j - 1, 0)][i].p)
        const b = delta(around[(i + 1) % sides].p, around[(i + sides - 1) % sides].p)
        rim[i].n = unit([
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ]).map((x) => direction * x)
      }
      if (!j) continue
      const prev = rings[j - 1]
      for (let i = 0; i < sides; i++) {
        const a = prev[i], b = rim[i], c = rim[i + 1], d = prev[i + 1]
        coatTriangle(a, b, c)
        coatTriangle(a, c, d)
        if (j > 1 && j < steps && a.p[1] > 0.185) {
          guardHairs(a, b, c, d, fluff, patch)
        }
      }
    }
  }
  function coatTriangle(a, b, c) {
    tri([a.p, b.p, c.p], '#ffffff', [a.n, b.n, c.n], [a.uv, b.uv, c.uv])
  }

  // The long guard hairs pick up the same marking as their roots. Keeping
  // the roots in the mesh makes them move with the chest and the ears.
  let seed = 37
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  function guardHairs(a, b, c, d, fluff, patch) {
    const along = delta(b.p, a.p)
    const across = delta(d.p, a.p)
    const area = Math.hypot(...along) * Math.hypot(...across)
    const count = Math.floor(area * 3900 + random())
    if (!count) return
    const tangent = unit(along)
    const span = unit(across)
    for (let i = 0; i < count; i++) {
      const u = random(), v = random()
      const at = (key) => mix(mix(a[key], b[key], u), mix(d[key], c[key], u), v)
      const p = at('p'), n = at('n'), uv = at('uv')
      const length = fluff * (0.55 + 0.65 * random())
      const width = 0.0005 + random() * 0.0012
      let flow = 1, sweep = random() * 0.6 - 0.3
      if (patch === faceCoat) {
        flow = n[1] - 0.16
        const midline = coatPatch[0] + faceCoat[0] + faceCoat[2] / 2
        sweep += Math.sign(uv[0] * 2048 - midline) * 0.84
      } else if (patch === backCoat) {
        sweep += 0.68
      }
      const root = (side) => p.map((x, k) => x - n[k] * 0.001 + side * width * span[k])
      const tip = p.map((x, k) =>
        x + length * (flow * tangent[k] + sweep * span[k] + 0.38 * n[k]),
      )
      tri([root(-1), root(1), tip], '#ffffff', [n, n, n], [uv, uv, uv])
    }
  }

  // Interpolate the same landmarks along the spine and around the ribs.
  // The knee, waist and hip share one skin, including the fold above the leg.
  function spline(points, t, closed = false) {
    const last = points.length - 1
    const pos = t * (closed ? points.length : last)
    const i = Math.floor(pos)
    const f = pos - i
    const index = (k) =>
      closed ? (k + points.length) % points.length : Math.max(0, Math.min(k, last))
    const [a, b, c, d] = [-1, 0, 1, 2].map((offset) => points[index(i + offset)])
    return b.map((x, k) => {
      const start = (c[k] - a[k]) / 2
      const end = (d[k] - x) / 2
      const slope = c[k] - x
      return x + f * (start + f * (3 * slope - 2 * start - end + f * (start + end - 2 * slope)))
    })
  }
  // X, rear edge, ridge height/depth, fold height/depth, knee height/depth, front edge.
  const torso = [
    [-0.405, -0.056, 0.299, -0.056, 0.299, -0.056, 0.299, -0.056, -0.056],
    [-0.4, -0.101, 0.346, -0.056, 0.329, -0.014, 0.308, -0.001, 0.008],
    [-0.382, -0.157, 0.397, -0.056, 0.361, 0.019, 0.322, 0.058, 0.079],
    [-0.327, -0.231, 0.446, -0.071, 0.384, 0.042, 0.33, 0.09, 0.125],
    [-0.229, -0.305, 0.476, -0.104, 0.392, 0.027, 0.344, 0.072, 0.128],
    [-0.096, -0.351, 0.481, -0.133, 0.36, 0.021, 0.313, 0.066, 0.134],
    [0.004, -0.362, 0.483, -0.128, 0.343, 0.036, 0.345, 0.129, 0.211],
    [0.103, -0.35, 0.501, -0.11, 0.377, 0.042, 0.41, 0.138, 0.242],
    [0.229, -0.303, 0.523, -0.058, 0.449, 0.066, 0.459, 0.14, 0.234],
    [0.339, -0.226, 0.494, -0.015, 0.461, 0.061, 0.425, 0.127, 0.198],
    [0.408, -0.135, 0.423, 0.012, 0.405, 0.064, 0.372, 0.104, 0.139],
    [0.444, -0.036, 0.343, 0.026, 0.339, 0.056, 0.329, 0.073, 0.08],
    [0.451, 0.024, 0.299, 0.024, 0.299, 0.024, 0.299, 0.024, 0.024],
  ]
  part('cat', { breathing: true })
  surface(44, 36, backCoat, (t, v) => {
    const [x, rear, high, ridge, hollow, fold, thigh, knee, front] = spline(torso, t)
    const base = 0.299 - Math.min(0.16, (front - rear) * 0.57)
    const [y, z] = spline([
      [base, ridge],
      [base + 0.19 * (high - base), rear + 0.14 * (ridge - rear)],
      [base + 0.54 * (high - base), rear],
      [base + 0.88 * (high - base), rear + 0.37 * (ridge - rear)],
      [high, ridge],
      [high - 0.31 * (high - hollow), ridge + 0.60 * (fold - ridge)],
      [hollow, fold],
      [thigh, knee],
      [thigh - 0.17 * (thigh - base), knee + 0.68 * (front - knee)],
      [base + 0.49 * (thigh - base), front],
      [base + 0.12 * (thigh - base), front - 0.2 * (front - knee)],
      [base, fold],
    ], v, true)
    return [point(x, y, z), (x + 0.405) / 0.856, v]
  }, -1, 0.018)

  // Curve each wrist in toward the chest, spreading the toes where the
  // cheek bears down on them. The far paw peeks out beside the near paw.
  part('cat')
  for (const side of [-1, 1]) {
    const leg = side < 0 ? [
      [-0.326, 0.249, 0.04, 0.074, 0.079],
      [-0.349, 0.219, 0.142, 0.067, 0.064],
      [-0.315, 0.205, 0.237, 0.056, 0.048],
      [-0.249, 0.205, 0.274, 0.048, 0.045],
      [-0.186, 0.207, 0.306, 0.061, 0.049],
      [-0.154, 0.205, 0.331, 0.057, 0.044],
      [-0.134, 0.201, 0.346, 0.042, 0.036],
      [-0.124, 0.199, 0.353, 0.024, 0.022],
      [-0.12, 0.198, 0.356, 0, 0],
    ] : [
      [-0.056, 0.241, 0.034, 0.059, 0.058],
      [-0.046, 0.202, 0.13, 0.05, 0.049],
      [-0.075, 0.208, 0.212, 0.049, 0.05],
      [-0.094, 0.21, 0.255, 0.054, 0.049],
      [-0.099, 0.206, 0.287, 0.052, 0.045],
      [-0.105, 0.201, 0.309, 0.038, 0.033],
      [-0.109, 0.195, 0.319, 0, 0],
    ]
    surface(22, 32, sock, (t, v) => {
      const [x, y, z, width, height] = spline(leg, t)
      const angle = tau * v
      const across = Math.sin(angle)
      const spread = (side < 0 ? 0.88 : -0.35) * Math.min(1, t * 2)
      const lateral = width * across
      const groove = bell((Math.abs(lateral) - 0.019) / 0.0055) * bell((t - 0.8) / 0.1)
      const reach = 0.008 * groove
      return [point(
        x + lateral * Math.cos(spread) - reach * Math.sin(spread),
        Math.max(0.158, y + (height - reach) * Math.cos(angle)),
        z - lateral * Math.sin(spread) - reach * Math.cos(spread),
      ), t, v]
    }, 1, 0.007)
  }

  // The cat rests one cheek on its wrist. Roll and pitch the whole head,
  // including the ear pivots, whisker roots and contours of the eyelids.
  const yaw = 0.215, roll = -0.195, pitch = -0.081
  function head(x, y, z) {
    const across = x * Math.cos(roll) - y * Math.sin(roll)
    const up = y * Math.cos(roll) + x * Math.sin(roll)
    const forward = z * Math.cos(pitch) + up * Math.sin(pitch)
    return point(
      -0.219 + across * Math.cos(yaw) + forward * Math.sin(yaw),
      0.326 + up * Math.cos(pitch) - z * Math.sin(pitch),
      0.143 + forward * Math.cos(yaw) - across * Math.sin(yaw),
    )
  }
  // Keep the lower cheeks full down to the jaw. A short bridge separates
  // the two whisker pads, each curving back into the corner of the mouth.
  const headHeight = 0.148
  function skull(y) {
    const h = y / headHeight
    const r = Math.sqrt(Math.max(0, 1 - Math.abs(h) ** 2.28))
    const cheeks = 0.016 * bell((h + 0.34) / 0.39)
    return [r * (0.178 + cheeks), 0.141 * r, -0.005 * h]
  }
  function relief(x, y) {
    const spot = (cx, cy, w, h) => bell((Math.abs(x) - cx) / w) * bell((y - cy) / h)
    return 0.009 * spot(0, -0.012, 0.029, 0.04)
      + 0.034 * spot(0.037, -0.042, 0.034, 0.026)
      + 0.024 * spot(0, -0.083, 0.063, 0.024)
      + 0.014 * spot(0.105, -0.042, 0.05, 0.049)
      + 0.007 * spot(0.074, 0.036, 0.05, 0.029)
      - 0.008 * spot(0.073, 0.006, 0.039, 0.017)
  }
  function face(x, y, offset = 0) {
    const [rx, rz, center] = skull(y)
    const front = Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))
    return head(x, y, center + (rz + relief(x, y)) * front + offset)
  }
  surface(36, 64, faceCoat, (t, v) => {
    const y = -headHeight * Math.cos(Math.PI * t)
    const [rx, rz, center] = skull(y)
    const a = tau * (v - 0.5)
    const x = rx * Math.sin(a), front = Math.cos(a)
    const z = center + rz * front + relief(x, y) * Math.max(0, front)
    return [head(x, y, z), Math.min(1, Math.max(0, 0.5 + a / 4.25)), 0.5 - y / (2 * headHeight)]
  }, -1, 0.012)

  // Tapered ribbons lie along the skin or arc out away from it.
  function stroke(path, width, color) {
    let last
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      const r = width * Math.sin(Math.PI * t) ** 0.56
      const edge = [path(t, -r), path(t, r)]
      if (last) {
        tri([last[0], edge[0], edge[1]], color)
        tri([last[0], edge[1], last[1]], color)
      }
      last = edge
    }
  }
  for (const side of [-1, 1]) {
    part('catEar', { earSide: side, pivot: head(side * 0.12, 0.079, 0) })
    // The ear flares at its base. Curl the rim forward around the hollow
    // and sweep the outer corner back into the fur of the cheek.
    function ear(t, v) {
      const a = tau * (v - 0.25)
      const across = Math.sin(a), depth = Math.cos(a)
      const width = 0.083 * (1 - t) ** 0.64 * (1 - 0.45 * (1 - t) ** 4)
      const bowl = Math.max(0, depth) ** 3 * Math.sin(t * Math.PI) ** 0.6
      const x = 0.104 + (side < 0 ? 0.054 : 0.04) * t + width * across
      const y = 0.05 + (side < 0 ? 0.124 : 0.132) * t - width * across * 0.31
      const z = 0.046 - 0.053 * t - 0.054 * (1 - t) ** 4
        + width * (0.81 * depth - 0.52 * bowl - 0.22 * across)
      return [head(side * x, y, z), Math.min(1, 2 * v), 1 - t]
    }
    surface(13, 24, earCoat, ear, -side, 0.008)
    for (let i = 0; i < 17; i++) {
      const t = 0.25 + random() * 0.32
      const edge = 0.35 + random() * 0.084
      const base = ear(t, edge)[0]
      const end = ear(t + random() * 0.34, edge - 0.07 - random() * 0.12)[0]
      stroke((s, r) => {
        const p = mix(base, end, s)
        p[1] += r + 0.005 * Math.sin(Math.PI * s)
        p[2] += 0.009 * Math.sin(Math.PI * s)
        return p
      }, 0.0012, i % 3 ? '#ffdeb4' : '#f0bf86')
    }
  }

  part('cat')
  for (const side of [-1, 1]) {
    stroke((t, r) => {
      const x = side * (0.037 + 0.074 * t)
      const y = 0.006 + 0.001 * t - 0.006 * Math.sin(Math.PI * t)
      return face(x, y + r, 0.004)
    }, 0.0033, '#49291d')
    stroke((t, r) => face(side * 0.043 * t, -0.052 - 0.008 * Math.sin(t * Math.PI) - 0.004 * t + r, 0.004),
      0.0016, '#885845')
    for (let i = 0; i < 5; i++) {
      const x = 0.046 + 0.007 * (i % 2)
      const y = -0.041 + (i - 2) * 0.005
      const root = face(side * x, y, 0.002)
      const tip = head(side * (0.21 + 0.026 * Math.sin(i * 2)), y + 0.023 * (i - 2) - 0.011, 0.133)
      stroke((t, r) => {
        const p = mix(root, tip, t)
        p[1] += 0.017 * Math.sin(Math.PI * t) + r
        p[2] += 0.03 * Math.sin(Math.PI * t)
        return p
      }, 0.0012, '#fff4d9')
    }
    for (let i = 0; i < 7; i++) {
      const x = side * (0.029 + (i % 4) * 0.01)
      const y = -0.038 - 0.009 * Math.floor(i / 4) + 0.002 * (i % 2)
      stroke((t, r) => face(x + (t - 0.5) * 0.003, y + r, 0.003), 0.0013, '#c08f65')
    }
  }
  // Round over the wings of the nose and let the central groove meet the lip.
  stroke((t, r) => face(r, -0.031 - 0.023 * t, 0.006), 0.002, '#825046')
  const nose = face(0, -0.024, 0.016)
  for (const side of [-1, 1]) {
    const outline = [
      [0, -0.018], [0.012, -0.017], [0.02, -0.02], [0.018, -0.025],
      [0.011, -0.028], [0.005, -0.034], [0, -0.035],
    ].map(([x, y]) => face(side * x, y, 0.008))
    for (let i = 1; i < outline.length; i++) {
      tri([nose, outline[i - 1], outline[i]], i <= 2 ? '#ef9984' : '#b25e52')
    }
    stroke((t, r) =>
      face(side * (0.006 + 0.012 * t), -0.028 + 0.004 * t + 0.002 * Math.sin(Math.PI * t) + r, 0.015),
      0.0022, '#65382d')
  }

  // Sweep the tail out from behind the hip and back over the tucked toes.
  const tail = [
    [0.314, 0.256, -0.13, 0.058],
    [0.402, 0.232, -0.044, 0.057],
    [0.417, 0.215, 0.076, 0.056],
    [0.361, 0.209, 0.187, 0.055],
    [0.253, 0.206, 0.264, 0.053],
    [0.131, 0.205, 0.285, 0.051],
    [0.034, 0.202, 0.28, 0.046],
    [-0.013, 0.212, 0.263, 0.042],
    [-0.031, 0.238, 0.243, 0.035],
    [-0.031, 0.257, 0.222, 0.022],
    [-0.029, 0.265, 0.211, 0],
  ]
  surface(45, 16, brush, (t, v) => {
    const [x, y, z, radius] = spline(tail, t)
    const [dx, , dz] = delta(spline(tail, t + 0.002), spline(tail, t - 0.002))
    const angle = Math.atan2(-dx, dz)
    const radial = radius * Math.sin(tau * v)
    return [point(
      x + radial * Math.cos(angle),
      y - 0.94 * radius * Math.cos(tau * v),
      z + radial * Math.sin(angle),
    ), t, v]
  }, -1, 0.01)
}

// The chest expands most behind the shoulders. The resting flank stays on the cushion.
export function createCatBreathing(model, parts, upload) {
  const body = parts.find((part) => part.breathing)
  const mesh = model.subarray(body.start, body.end)
  const height = new Float32Array(mesh.length / 12)
  const lift = new Float32Array(height.length)
  for (let i = 0; i < height.length; i++) {
    height[i] = mesh[i * 12 + 1]
    const across = (mesh[i * 12] - catBed.x + 0.104) / 0.242
    lift[i] = 0.012 * Math.exp(-across * across) * Math.max(0, (height[i] - 0.236) / 0.27)
  }
  let last = 0
  return (seconds) => {
    const cycle = seconds * 2.16 + 0.12 * Math.sin(seconds * 0.78)
    const amount = (0.5 - 0.5 * Math.cos(cycle)) ** 1.35
    if (amount === last || (amount && Math.abs(amount - last) < 0.035)) return
    for (let i = 0; i < height.length; i++) mesh[i * 12 + 1] = height[i] + amount * lift[i]
    last = amount
    upload(body.start, mesh)
  }
}
