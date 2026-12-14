import { objects } from './studioObjects.js'

// Sculpt the seated developer in room units. Head details share a local frame
// so the hair and headphones all follow the gaze toward the chart.
export function buildDeveloper({ tri, oval, tube, part = () => {} }) {
  const px = -0.68
  const tau = Math.PI * 2
  const skin = '#d69a77',
    cloth = '#cf7550',
    denim = '#465566'
  const unit = (v) => {
    const length = Math.hypot(...v) || 1
    return v.map((n) => n / length)
  }
  const diff = (a, b) => a.map((v, i) => v - b[i])
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]

  function skinSurface(rows, color, materialUV = null) {
    const count = rows[0].length
    const normals = rows.map((row, j) =>
      row.map((_, i) => {
        const around = diff(row[(i + 1) % count], row[(i + count - 1) % count])
        const along = diff(rows[Math.min(j + 1, rows.length - 1)][i], rows[Math.max(0, j - 1)][i])
        return unit(cross(along, around))
      }),
    )
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count
        for (const corners of [
          [
            [j - 1, i],
            [j, k],
            [j - 1, k],
          ],
          [
            [j - 1, i],
            [j, i],
            [j, k],
          ],
        ]) {
          tri(
            corners.map(([r, c]) => rows[r][c]),
            color,
            corners.map(([r, c]) => normals[r][c]),
            materialUV && corners.map(() => materialUV),
          )
        }
      }
  }
  // Cross sections specify height, width radius, depth radius, and centre depth.
  function torso(sections, color, fold = 0) {
    skinSurface(
      sections.map(([y, rx, rz, z], j) =>
        Array.from({ length: 40 }, (_, i) => {
          const a = (i * tau) / 40
          const wrinkle = fold * Math.sin(a * 7 + j * 0.36) * Math.cos(2 * a + j * 0.18)
          return [px + (rx + wrinkle) * Math.cos(a), y, z + (rz + wrinkle) * Math.sin(a)]
        }),
      ),
      color,
    )
  }
  // Interpolate the seated leg through hip, kneecap and calf. The cross
  // sections turn with the leg so folds stay on the inside of the bend.
  torso(
    [
      [0.785, 0.233, 0.145, 0.741],
      [0.818, 0.28, 0.18, 0.745],
      [0.86, 0.286, 0.19, 0.744],
      [0.92, 0.261, 0.167, 0.735],
    ],
    denim,
  )
  for (const side of [-1, 1]) {
    const x = px + side * 0.208,
      knee = 0.055 + side * 0.055,
      ankle = knee - 0.17
    const shin = (t) => knee + (ankle - knee) * t
    const leg = [
      [0.126, 0.868, 0.846, 0.135, 0.105],
      [0.15, 0.886, 0.707, 0.168, 0.144],
      [0.183, 0.879, 0.496, 0.162, 0.145],
      [0.202, 0.85, 0.285, 0.149, 0.132],
      [0.208, 0.804, knee + 0.025, 0.141, 0.122],
      [0.208, 0.742, knee - 0.013, 0.129, 0.113],
      [0.208, 0.647, shin(0.28), 0.115, 0.099],
      [0.205, 0.539, shin(0.52), 0.12, 0.107],
      [0.206, 0.415, shin(0.76), 0.109, 0.095],
      [0.208, 0.308, shin(0.94), 0.098, 0.085],
      [0.208, 0.248, ankle, 0.099, 0.086],
      [0.208, 0.216, ankle, 0.094, 0.082],
    ]
    const steps = 4
    const path = Array.from({ length: (leg.length - 1) * steps + 1 }, (_, j) => {
      const i = Math.min(leg.length - 2, Math.floor(j / steps)),
        t = j / steps - i
      return leg[i].map((a, k) => {
        const b = leg[i + 1][k],
          da = (b - leg[Math.max(0, i - 1)][k]) * 0.5
        const db = (leg[Math.min(i + 2, leg.length - 1)][k] - a) * 0.5
        return a + (b - a) * t * t * (3 - 2 * t) + t * (1 - t) * (da * (1 - t) - db * t)
      })
    })
    const rows = path.map(([offset, y, z, w, h], j) => {
      const tangent = unit(
        diff(
          path[Math.min(j + 1, path.length - 1)].slice(0, 3),
          path[Math.max(0, j - 1)].slice(0, 3),
        ),
      )
      tangent[0] *= side
      const up = unit(cross(tangent, [1, 0, 0])),
        across = cross(up, tangent)
      return Array.from({ length: 40 }, (_, i) => {
        const a = (-i * tau) / 40,
          bend = j / steps + 0.27 * Math.cos(a) * side
        const inside = Math.max(0, Math.sin(a))
        const crease =
          -0.015 * inside * Math.exp(-((bend - 5.25) ** 2) / 0.13) +
          0.009 * inside * Math.exp(-((bend - 5.72) ** 2) / 0.17) +
          0.009 * Math.cos(6 * bend + 1.2 * Math.cos(a)) * Math.exp(-((bend - 9.85) ** 2) / 0.64)
        return [px + side * offset, y, z].map(
          (v, k) => v + (w + crease) * Math.cos(a) * across[k] + (h + crease) * Math.sin(a) * up[k],
        )
      })
    })
    skinSurface(rows, denim)
    const hem = rows.at(-1)
    const hemRing = (drop, scale) =>
      hem.map(([hx, hy, hz]) => [x + (hx - x) * scale, hy - drop, ankle + (hz - ankle) * scale])
    const turnUp = hemRing(0.009, 1.06)
    skinSurface([hem, hemRing(0.004, 1.06), turnUp], '#718292')
    skinSurface([turnUp, hemRing(0.027, 1.047), hemRing(0.031, 0.91)], '#596b80')
    // Build the sole from a footprint with a broader ball and a narrow heel.
    // Toe spring and outward foot rotation are shared by every shoe panel.
    function shoePoint(lateral, height, forward) {
      const angle = side * 0.12
      return [
        x + lateral * Math.cos(angle) + forward * Math.sin(angle),
        height,
        ankle + lateral * Math.sin(angle) - forward * Math.cos(angle),
      ]
    }
    function sole(a, h, scale) {
      const f = Math.cos(a)
      const forward = 0.09 + 0.249 * f
      const ball = 0.5 + 0.5 * Math.sin(f * 2.4)
      const lateral =
        scale *
        0.139 *
        (0.83 + 0.17 * ball) *
        Math.sign(Math.sin(a)) *
        Math.abs(Math.sin(a)) ** 0.78
      return shoePoint(lateral, h + 0.022 * Math.max(f, 0) ** 3, forward * scale)
    }
    function welt(levels, color) {
      skinSurface(
        levels.map(([h, scale]) =>
          Array.from({ length: 48 }, (_, i) => sole((i * tau) / 48, h, scale)),
        ),
        color,
      )
    }
    welt(
      [
        [0.03, 0.97],
        [0.038, 1.013],
        [0.052, 1.015],
      ],
      '#6b5140',
    )
    welt(
      [
        [0.052, 1.015],
        [0.061, 1.025],
        [0.082, 1.018],
        [0.091, 0.986],
      ],
      '#eee1c9',
    )
    // The quarter and toe overlay follow the same curved surface as the laces.
    const last = [
      [-0.155, 0, 0.091],
      [-0.148, 0.05, 0.177],
      [-0.132, 0.082, 0.2],
      [-0.094, 0.103, 0.216],
      [-0.054, 0.111, 0.222],
      [-0.015, 0.113, 0.22],
      [0.028, 0.114, 0.224],
      [0.07, 0.116, 0.229],
      [0.11, 0.119, 0.216],
      [0.151, 0.126, 0.194],
      [0.19, 0.13, 0.171],
      [0.231, 0.123, 0.15],
      [0.268, 0.112, 0.138],
      [0.3, 0.088, 0.128],
      [0.324, 0.059, 0.119],
      [0.336, 0.023, 0.115],
      [0.338, 0, 0.111],
    ]
    function upperHeight(f, lateral) {
      const next = last.findIndex((row) => row[0] >= f)
      const [f1, w1, h1] = last[Math.max(0, next - 1)],
        [f2, w2, h2] = last[next]
      const t = (f - f1) / (f2 - f1 || 1),
        width = w1 + t * (w2 - w1),
        top = h1 + t * (h2 - h1)
      const base = 0.089 + 0.022 * Math.max(f / 0.338, 0) ** 3
      return base + (top - base) * Math.max(0, 1 - (width ? lateral / width : 0) ** 2) ** 0.4
    }
    function panel(sections, color) {
      skinSurface(
        sections.map(([f, w]) =>
          Array.from({ length: 40 }, (_, i) => {
            const a = (i * tau) / 40,
              lateral = w * Math.cos(a)
            const y =
              Math.sin(a) > 0
                ? upperHeight(f, lateral)
                : 0.089 + 0.022 * Math.max(f / 0.338, 0) ** 3
            const overlay =
              0.018 * Math.exp(-(((f + 0.054) / 0.045) ** 2)) -
              0.014 * Math.exp(-(((f - 0.231) / 0.047) ** 2))
            return shoePoint(lateral, y, f + overlay * Math.cos(a) ** 2)
          }),
        ),
        color,
      )
    }
    panel(last.slice(0, 5), '#53726a')
    panel(last.slice(4, 12), '#e8d9be')
    panel(last.slice(11), '#b39874')
    // The fabric heel pull wraps over the back of the suede counter.
    const heel = [
      [-0.157, 0.108, 0.016],
      [-0.157, 0.155, 0.016],
      [-0.147, 0.192, 0.015],
      [-0.14, 0.21, 0.014],
      [-0.129, 0.216, 0.014],
      [-0.118, 0.203, 0.014],
      [-0.117, 0.175, 0.014],
    ].map(([z, y, width]) => [
      shoePoint(-width, y, z),
      shoePoint(width, y, z),
      shoePoint(width, y, z + 0.006),
      shoePoint(-width, y, z + 0.006),
    ])
    skinSurface(heel, '#d58b54')
    // A tapered tongue and two low suede eyestays sit flush on the instep.
    function upperStrip(profile, color) {
      const grid = profile.map(([f, l, r, lift]) =>
        Array.from({ length: 9 }, (_, i) => {
          const u = i / 8,
            lateral = l + (r - l) * u
          return shoePoint(
            lateral,
            upperHeight(f, lateral) + lift + 0.0015 * Math.sin(Math.PI * u),
            f,
          )
        }),
      )
      for (let j = 1; j < grid.length; j++)
        for (let i = 0; i < 8; i++) {
          const a = grid[j - 1][i],
            b = grid[j - 1][i + 1],
            c = grid[j][i + 1],
            d = grid[j][i]
          tri([a, b, c], color)
          tri([a, c, d], color)
        }
    }
    upperStrip(
      [
        [0.043, -0.036, 0.036, 0.004],
        [0.055, -0.051, 0.051, 0.005],
        [0.112, -0.049, 0.049, 0.002],
        [0.182, -0.038, 0.038, 0.001],
      ],
      '#c3ad91',
    )
    for (const sign of [-1, 1]) {
      const strip = [
        [0.041, 0.049, 0.089],
        [0.083, 0.051, 0.094],
        [0.132, 0.05, 0.083],
        [0.183, 0.041, 0.058],
      ]
      upperStrip(
        strip.map(([f, l, r]) => [f, sign > 0 ? l : -r, sign > 0 ? r : -l, 0.003]),
        '#ac9c86',
      )
    }
    for (let j = 0; j < 3; j++)
      for (const sign of [-1, 1]) {
        const f = 0.072 + j * 0.035
        const lace = Array.from({ length: 9 }, (_, i) => {
          const t = i / 8,
            lateral = sign * (0.057 - 0.112 * t),
            forward = f + 0.032 * t
          const lift = 0.005 + (0.004 + (sign + 1) * 0.002) * Math.sin(Math.PI * t)
          return shoePoint(lateral, upperHeight(forward, lateral) + lift, forward)
        })
        skinSurface(
          lace.map((p, i) => {
            const tangent = unit(
              diff(lace[Math.min(i + 1, lace.length - 1)], lace[Math.max(i - 1, 0)]),
            )
            const across = unit(cross([0, 1, 0], tangent)),
              up = cross(tangent, across)
            return Array.from({ length: 8 }, (_, k) =>
              p.map(
                (v, axis) =>
                  v +
                  0.0038 * Math.cos((tau * k) / 8) * across[axis] -
                  0.0026 * Math.sin((tau * k) / 8) * up[axis],
              ),
            )
          }),
          '#efe3ca',
        )
      }
  }

  torso(
    [
      [0.829, 0.23, 0.18, 0.76],
      [0.85, 0.293, 0.208, 0.75],
      [0.89, 0.306, 0.221, 0.75],
      [0.92, 0.31, 0.222, 0.75],
    ],
    '#a85438',
  )
  const shirtSections = [
    [0.895, 0.304, 0.221, 0.75],
    [0.925, 0.323, 0.236, 0.743],
    [0.969, 0.335, 0.244, 0.736],
    [1.01, 0.321, 0.224, 0.735],
    [1.09, 0.313, 0.224, 0.715],
    [1.18, 0.332, 0.248, 0.685],
    [1.28, 0.35, 0.259, 0.656],
    [1.38, 0.37, 0.267, 0.629],
    [1.45, 0.387, 0.25, 0.605],
    [1.51, 0.361, 0.228, 0.585],
    [1.559, 0.282, 0.19, 0.566],
    [1.602, 0.152, 0.134, 0.543],
  ]
  // Cut two armholes into the shirt. The sleeves reuse the boundary vertices,
  // including their averaged normals, so the shoulder is one cloth surface.
  const shirt = shirtSections.map(([y, rx, rz, z], j) =>
    Array.from({ length: 40 }, (_, i) => {
      const a = (i * tau) / 40,
        fold = 0.006 * Math.sin(a * 7 + j * 0.36) * Math.cos(2 * a + j * 0.18)
      return [px + (rx + fold) * Math.cos(a), y, z + (rz + fold) * Math.sin(a)]
    }),
  )
  const shirtFaces = [],
    sleeveFaces = new Map(),
    normalSum = new Map()
  function addQuad(faces, normals, a, b, c, d) {
    for (const points of [
      [a, b, c],
      [a, c, d],
    ]) {
      const normal = cross(diff(points[1], points[0]), diff(points[2], points[0]))
      for (const p of points) {
        if (!normals.has(p)) normals.set(p, [0, 0, 0])
        const sum = normals.get(p)
        for (let k = 0; k < 3; k++) sum[k] += normal[k]
      }
      faces.push(points)
    }
  }
  const wrists = new Map()
  const bottom = 6,
    top = 10,
    half = 4
  for (let j = 0; j < shirt.length - 1; j++)
    for (let i = 0; i < 40; i++) {
      if (j >= bottom && j < top && (i + half) % 20 < 2 * half) continue
      const k = (i + 1) % 40
      addQuad(shirtFaces, normalSum, shirt[j][i], shirt[j + 1][i], shirt[j + 1][k], shirt[j][k])
    }
  for (const side of [-1, 1]) {
    const center = side === 1 ? 0 : 20
    const at = (j, i) => shirt[j][(center + i + 40) % 40]
    const rim = []
    for (let i = half; i > -half; i--) rim.push(at(bottom, i))
    for (let j = bottom; j < top; j++) rim.push(at(j, -half))
    for (let i = -half; i < half; i++) rim.push(at(top, i))
    for (let j = top; j > bottom; j--) rim.push(at(j, half))

    const wristX = px + 0.13 + side * 0.26,
      wristZ = -0.29 + side * 0.025
    const handPoint = (lateral, y, z) => {
      const curl = Math.max(0, Math.min(1, (z + 0.225) / 0.24))
      const lift = 0.06 * curl * (2 - curl) - 0.024
      return [wristX + side * lateral, y + lift - 0.065 * lateral, wristZ + z]
    }
    function handRing(z, w, h, y, shift = 0) {
      return Array.from({ length: rim.length }, (_, j) => {
        const a = (side * tau * j) / rim.length
        return handPoint(shift + w * Math.cos(a), y + h * Math.sin(a), z)
      })
    }
    const cuff = [
      handRing(0.112, 0.08, 0.062, 1.403),
      handRing(0.094, 0.079, 0.06, 1.403),
      handRing(0.078, 0.081, 0.062, 1.404),
      handRing(0.038, 0.077, 0.058, 1.405),
      handRing(0.014, 0.073, 0.053, 1.405),
      handRing(0.014, 0.055, 0.037, 1.405),
    ]
    wrists.set(side, { handPoint, cuff })
    const elbow = px + side * 0.379
    const stations = [
      [px + side * 0.343, 1.416, 0.563, 0.125, 0.134],
      [px + side * 0.365, 1.389, 0.514, 0.126, 0.132],
      [elbow + side * 0.01, 1.333, 0.443, 0.117, 0.125],
      [elbow + side * 0.02, 1.303, 0.38, 0.119, 0.117],
      [elbow + side * 0.025, 1.292, 0.312, 0.117, 0.113],
      [elbow + side * 0.02, 1.303, 0.251, 0.104, 0.104],
      [elbow + side * 0.013, 1.322, 0.197, 0.111, 0.11],
      [elbow, 1.353, 0.122, 0.108, 0.105],
      [elbow * 0.72 + wristX * 0.28, 1.392, 0.028, 0.1, 0.094],
      [elbow * 0.46 + wristX * 0.54, 1.433, -0.057, 0.096, 0.081],
      [elbow * 0.23 + wristX * 0.77, 1.45, wristZ + 0.16, 0.099, 0.076],
      [elbow * 0.1 + wristX * 0.9, 1.449, wristZ + 0.129, 0.092, 0.072],
      [...handPoint(0, 1.403, 0.112), 0.08, 0.062],
    ]
    const rings = stations.map(([x, y, z, w, h], j) => {
      // The last sleeve ring is the cuff's back edge in sleeve winding order.
      if (j === stations.length - 1) {
        const first = side === 1 ? 0 : rim.length / 2
        return rim.map((_, i) => cuff[0][(first - i + rim.length) % rim.length])
      }
      const tangent = unit(
        diff(
          stations[Math.min(j + 1, stations.length - 1)].slice(0, 3),
          stations[Math.max(j - 1, 0)].slice(0, 3),
        ),
      )
      const up = unit(cross(tangent, [1, 0, 0])),
        across = cross(up, tangent)
      return rim.map((_, i) => {
        const angle = (i * tau) / rim.length
        // A relaxed sleeve gathers above the cuff and along the inner elbow.
        const gathering = 0.006 * Math.cos(5 * angle + j * 0.66 + side)
        const crease = j === 5 ? 0.017 * Math.max(0, -Math.sin(angle)) : 0
        const fold = gathering - crease
        const dx = (w + fold) * Math.cos(angle)
        const dy = (h + fold) * Math.sin(angle)
        return [x, y, z].map((v, k) => v + dx * across[k] + dy * up[k])
      })
    })
    // Match the sleeve's rotation to the armhole before bridging the rings.
    let start = 0,
      best = Infinity
    for (let offset = 0; offset < rim.length; offset++) {
      const error = rim.reduce((sum, p, i) => {
        const q = rings[0][(offset + i) % rim.length]
        return sum + (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2
      }, 0)
      if (error < best) {
        best = error
        start = offset
      }
    }
    const faces = []
    let previous = rim
    for (const ring of rings) {
      const next = rim.map((_, i) => ring[(start + i) % rim.length])
      for (let i = 0; i < rim.length; i++) {
        const k = (i + 1) % rim.length
        addQuad(faces, normalSum, previous[i], previous[k], next[k], next[i])
      }
      previous = next
    }
    sleeveFaces.set(side, faces)
  }
  for (const [p, n] of normalSum) normalSum.set(p, unit(n))
  function emitCloth(faces) {
    for (const points of faces)
      tri(
        points,
        cloth,
        points.map((p) => normalSum.get(p)),
        [[-4, -1], [-4, -1], [-4, -1]],
      )
  }
  emitCloth(shirtFaces)
  // The hood hangs lower at its back seam. Roll the opening back inside
  // the fabric so the inner lining is visible above the chair.
  const hood = [
    [1.282, 0.028, 0.013, 0.889, 0],
    [1.323, 0.115, 0.052, 0.916, 0.017],
    [1.391, 0.209, 0.085, 0.887, 0.042],
    [1.466, 0.25, 0.112, 0.834, 0.052],
    [1.514, 0.254, 0.135, 0.779, 0.05],
    [1.536, 0.248, 0.14, 0.741, 0.046],
    [1.554, 0.255, 0.156, 0.731, 0.047],
    [1.593, 0.26, 0.168, 0.707, 0.045],
    [1.628, 0.239, 0.177, 0.672, 0.033],
    [1.647, 0.218, 0.17, 0.64, 0.022],
    [1.644, 0.196, 0.154, 0.621, 0.019],
    [1.625, 0.175, 0.135, 0.609, 0.015],
    [1.591, 0.16, 0.124, 0.604, 0.014],
    [1.553, 0.131, 0.108, 0.579, 0.007],
  ].map(([y, rx, rz, z, sag], j) =>
    Array.from({ length: 64 }, (_, i) => {
      const a = (tau * i) / 64
      const seam = i === 16 ? -0.006 : 0
      const fold = seam + 0.006 * Math.cos(5 * a + 0.26 * j) + 0.004 * Math.sin(8 * a - 0.4 * j)
      return [
        px + (rx + fold) * Math.cos(a),
        y - sag * Math.sin(a) + 0.005 * Math.sin(3 * a + 0.3 * j),
        z + (rz + fold) * Math.sin(a),
      ]
    }),
  )
  skinSurface(hood.slice(0, 11), '#d97b4f')
  skinSurface(hood.slice(10), '#a64d38')
  // Roll the collar inward around the base of the neck, higher at the nape.
  skinSurface(
    [
      [1.553, 0.17, 0.122],
      [1.583, 0.167, 0.127],
      [1.616, 0.148, 0.122],
      [1.623, 0.13, 0.104],
      [1.591, 0.1, 0.089],
    ].map(([y, rx, rz]) =>
      Array.from({ length: 64 }, (_, i) => {
        const a = (tau * i) / 64
        return [px + rx * Math.cos(a), y + 0.009 * Math.sin(a), 0.533 + rz * Math.sin(a)]
      }),
    ),
    '#ae5437',
  )

  // Elliptical facial sections narrow at the jaw and flatten across the cheeks.
  const headOrigin = [px + 0.029, 1.85, 0.44]
  const screen = objects.project
  const dx = screen.x - headOrigin[0],
    dz = screen.z - headOrigin[2]
  const distance = Math.hypot(dx, dz),
    rise = screen.y - headOrigin[1]
  const yaw = Math.atan2(dx, -dz)
  // The eye midpoint is above the rotation pivot in head space.
  const eyeHeight = 0.017
  const nod = Math.atan2(rise, distance) - Math.asin(eyeHeight / Math.hypot(rise, distance))
  function head([x, y, z]) {
    const tiltedY = y * Math.cos(nod) - z * Math.sin(nod),
      tiltedZ = y * Math.sin(nod) + z * Math.cos(nod)
    return [
      headOrigin[0] + x * Math.cos(yaw) - tiltedZ * Math.sin(yaw),
      headOrigin[1] + tiltedY,
      headOrigin[2] + x * Math.sin(yaw) + tiltedZ * Math.cos(yaw),
    ]
  }
  const chin = -0.224,
    crown = 0.269
  function faceSection(y) {
    const height = (y - chin) / (crown - chin)
    const radius = Math.sqrt(Math.max(0, 4 * height * (1 - height)))
    const jaw = 1 - 0.25 * (1 - height) ** 2
    // Bring the chin forward and tuck the underside back toward the neck.
    const lower = 1 - height
    return [0.23 * radius * jaw, 0.213 * radius, -0.105 * lower ** 4 + 0.016 * height]
  }
  // Continuous relief keeps the nose, sockets and cheeks joined in profile.
  function facialRelief(x, y) {
    const bump = (cx, cy, w, h) => Math.exp(-(((Math.abs(x) - cx) / w) ** 2 + ((y - cy) / h) ** 2))
    const nose =
      0.023 * bump(0, -0.011, 0.029, 0.07) +
      0.03 * bump(0, -0.043, 0.031, 0.022) +
      0.009 * bump(0.025, -0.054, 0.018, 0.012)
    const lips = 0.011 * bump(0, -0.103, 0.056, 0.012) + 0.013 * bump(0, -0.12, 0.05, 0.014)
    const chinPad = 0.021 * bump(0, -0.171, 0.079, 0.034)
    return (
      nose +
      lips +
      chinPad +
      0.014 * bump(0.119, -0.043, 0.074, 0.06) +
      0.009 * bump(0.069, 0.055, 0.067, 0.029) -
      0.008 * bump(0.089, 0.017, 0.056, 0.034)
    )
  }
  function faceDepth(x, y) {
    const [rx, rz, z] = faceSection(y)
    const front = Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))
    return z - front * (rz + facialRelief(x, y))
  }
  function facePoint(a, y) {
    const [rx, rz, z] = faceSection(y),
      x = rx * Math.cos(a),
      depth = Math.sin(a)
    return head([x, y, z + rz * depth + Math.min(0, depth) * facialRelief(x, y)])
  }

  // One continuous surface runs from the collar under the chin and up behind
  // the ears. Each meridian joins the jaw at its own height and tangent.
  const neckSteps = 13,
    faceSteps = 48,
    columns = 80
  const meridians = Array.from({ length: columns }, (_, i) => {
    const a = (tau * i) / columns,
      side = Math.cos(a),
      back = Math.sin(a)
    const jawY = -0.167 + 0.051 * back
    const jaw = facePoint(a, jawY),
      above = facePoint(a, jawY + 0.001)
    const base = [px + 0.145 * side, 1.547 + 0.008 * back, 0.538 + 0.114 * back]
    const inset = [px + 0.104 * side, 1.627 + 0.006 * back, 0.516 + 0.098 * back]
    const under = jaw.map((v, k) => v - (above[k] - v) * 18)
    const points = Array.from({ length: neckSteps }, (_, j) => {
      const t = j / neckSteps,
        u = 1 - t
      return base.map(
        (v, k) =>
          u ** 3 * v + 3 * u * u * t * inset[k] + 3 * u * t * t * under[k] + t ** 3 * jaw[k],
      )
    })
    for (let j = 0; j <= faceSteps; j++) {
      const t = j / faceSteps
      points.push(facePoint(a, jawY + (crown - jawY) * Math.sin((t * Math.PI) / 2)))
    }
    return points
  })
  skinSurface(
    meridians[0].map((_, j) => meridians.map((points) => points[j])),
    skin,
  )

  // Sweep broad locks from an offset crown. Each tapered end returns into
  // the head at the neckline, closing the silhouette even from below.
  const hairRows = 22,
    hairColumns = 112
  const hairPoints = Array.from({ length: hairRows + 1 }, (_, j) => {
    const t = j / hairRows
    return Array.from({ length: hairColumns }, (_, i) => {
      const a = (tau * i) / hairColumns
      const fringe = Math.max(0, -Math.sin(a))
      const roots = 12 * a + 1.25 * Math.sin(2 * a + 0.4) + 0.72 * Math.sin(5 * a)
      const flow = roots - 2.4 * t + 0.5 * Math.sin(Math.PI * t)
      const lock = (1 + Math.cos(flow)) * 0.5
      const edge =
        0.003 -
        0.113 * Math.sin(a) +
        0.043 * fringe * Math.cos(a) -
        (0.018 + 0.014 * fringe) * ((1 + Math.cos(roots)) * 0.5) ** 2 -
        0.014 * Math.cos(3 * a - 0.6)
      const start = Math.asin((edge - 0.04) / 0.265)
      const latitude = start + (Math.PI / 2 - start) * t
      const ring = Math.cos(latitude)
      const sweep = a + 0.49 * t + 0.14 * Math.sin(a) * Math.sin(Math.PI * t)
      const relief =
        (0.018 * lock ** 1.6 + 0.003 * Math.sin(2 * flow) + 0.005 * Math.sin(3 * a + 0.6)) *
        ring
      const y = 0.04 + 0.265 * Math.sin(latitude) + relief * Math.sin(Math.PI * t)
      const [edgeX, edgeZ, centerZ] = faceSection(edge)
      const ramp = Math.min(1, t / 0.18)
      const blend = ramp * ramp * (3 - 2 * ramp)
      const rx = ((edgeX * 0.993) / Math.cos(start)) * (1 - blend) + (0.247 + relief) * blend
      const rz = ((edgeZ * 0.993) / Math.cos(start)) * (1 - blend) + (0.246 + relief) * blend
      return head([
        rx * ring * Math.cos(sweep) - 0.025 * t * t,
        y,
        centerZ * (1 - blend) + 0.014 * blend + rz * ring * Math.sin(sweep) + 0.01 * t,
      ])
    })
  })
  const hairFinish = [-2, -1]
  skinSurface(hairPoints, '#392c2a', hairFinish)
  // Sweep tapered locks along the scalp. Each part starts inside the crown
  // and curls clear at the tip, breaking up the outline around the nape.
  const hairTones = ['#493934', '#40312e', '#4c3a35', '#40312f', '#483632']
  function lock(angle, top, bottom, width, bulge, twist, color) {
    const sections = Array.from({ length: 11 }, (_, j) => {
      const t = j / 10
      const a = angle + twist * (1 - t) - 0.11 * Math.sin(t * Math.PI)
      const latitude = top + (bottom - top) * t
      const radial = Math.cos(latitude)
      const bow = Math.sin(t * Math.PI) ** 0.7
      const radius = 0.235 + bulge * bow + 0.002 * t - 0.029 * t ** 5
      const x = radius * radial * Math.cos(a) - 0.017 * (1 - t)
      const y = 0.038 + (radius + 0.025) * Math.sin(latitude) - 0.014 * t
      const z = 0.018 + radius * radial * Math.sin(a)
      return Array.from({ length: 10 }, (_, k) => {
        const crossAngle = (tau * k) / 10
        const lateral = width * Math.cos(crossAngle) * bow * (1.26 - 0.56 * t)
        const lift = 0.014 * Math.sin(crossAngle) * bow
        return head([
          x - lateral * Math.sin(a) + lift * radial * Math.cos(a),
          y + lift * Math.sin(latitude),
          z + lateral * Math.cos(a) + lift * radial * Math.sin(a),
        ])
      })
    })
    skinSurface(sections, color, hairFinish)
  }
  for (let i = 0; i < 10; i++) {
    const a = 0.21 + 0.29 * i
    const length = Math.sin(a) * 0.35 + 0.08 * Math.cos(i * 4)
    lock(a, 0.96, -0.23 - length, 0.055, 0.019 + 0.005 * Math.sin(i * 4), 0.32, hairTones[i % 5])
    lock(a + 0.12, 1.49, 0.15 - 0.2 * Math.sin(i * 2), 0.051, 0.032, 0.47, hairTones[(i + 2) % 5])
  }
  lock(-0.72, 1.4, 0.02, 0.078, 0.036, -0.62, '#4b3530')
  lock(-0.44, 1.33, -0.1, 0.063, 0.019, -0.57, '#3e2e2d')
  // Taper each feature into the skin and follow the curvature at the temples.
  function feature(x0, x1, profile, color, offset = 0.001) {
    let previous
    for (let i = 0; i <= 16; i++) {
      const t = i / 16,
        x = x0 + (x1 - x0) * t
      const [y, upper, lower, lift] = profile(t)
      const section = [upper, 0, -lower].map((dy, k) =>
        head([x, y + dy, faceDepth(x, y + dy) - offset - (k === 1 ? lift : 0)]),
      )
      if (previous)
        for (let k = 0; k < 2; k++) {
          tri([previous[k], section[k], section[k + 1]], color)
          tri([previous[k], section[k + 1], previous[k + 1]], color)
        }
      previous = section
    }
  }
  const arch = (t) => Math.sin(Math.PI * t)
  const smile = (t) => -0.112 + 0.014 * (2 * t - 1) ** 2
  feature(-0.054, 0.054, (t) => [smile(t), 0.002 * arch(t), 0.0045 * arch(t), 0.0018], '#975e4f')
  feature(
    -0.043,
    0.043,
    (t) => [smile(0.1 + 0.8 * t) - 0.006, 0.001 * arch(t), 0.004 * arch(t), 0.002],
    '#c88870',
  )
  part('developerArms')
  for (const side of [-1, 1]) {
    const ear = head([side * 0.216, -0.028, 0.012])
    oval(...ear, 0.039, 0.071, 0.047, '#bf8469')
    function paired(inner, outer, profile, color, offset) {
      const left = side === 1 ? inner : -outer,
        right = side === 1 ? outer : -inner
      feature(left, right, (t) => profile(side === 1 ? t : 1 - t), color, offset)
    }
    const eyeLine = (t) => 0.012 + 0.005 * t
    paired(0.046, 0.139, (t) => [eyeLine(t), 0.02 * arch(t), 0.012 * arch(t), 0.002], '#f2ddc5')
    paired(
      0.068,
      0.112,
      (t) => [0.016, 0.016 * arch(t) ** 0.54, 0.011 * arch(t) ** 0.54, 0.002],
      '#4b3830',
      0.004,
    )
    paired(
      0.078,
      0.101,
      (t) => [0.017, 0.012 * arch(t) ** 0.56, 0.009 * arch(t) ** 0.56, 0.001],
      '#312b29',
      0.007,
    )
    const glint = side * 0.089 - 0.005
    feature(
      glint - 0.004,
      glint + 0.004,
      (t) => [0.022, 0.003 * arch(t), 0.003 * arch(t), 0],
      '#f2e3ca',
      0.01,
    )
    paired(
      0.045,
      0.143,
      (t) => [eyeLine(t) + 0.019 * arch(t), 0.003 * arch(t), 0.003 * arch(t), 0.001],
      '#554035',
      0.005,
    )
    paired(
      0.047,
      0.146,
      (t) => [0.06 + 0.013 * arch(t) - 0.006 * t, 0.006 * arch(t), 0.007 * (1 - t) ** 0.6, 0.002],
      '#62483a',
    )
  }

  // The padded band follows the scalp, and meets each cup behind its cushion.
  const band = Array.from({ length: 49 }, (_, i) => {
    const a = (i * Math.PI) / 48,
      c = Math.cos(a),
      s = Math.sin(a)
    const x = 0.266 * c - 0.017 * s,
      y = 0.012 + 0.301 * s,
      z = 0.042 - 0.025 * s
    return Array.from({ length: 20 }, (_, j) => {
      const b = (tau * j) / 20,
        padding = 0.015 * Math.cos(b)
      return head([x + padding * c, y + padding * s, z + 0.03 * Math.sin(b)])
    })
  })
  const metalFinish = [-3, -1]
  skinSurface(band, '#34514f')
  // The headband edge and sliding arms lead into a brass pivot on each cup.
  const bandEdge = band.map((ring) =>
    ring.slice(3, 8).map((p) => p.map((v, i) => v + 0.012 * (v - headOrigin[i]))),
  )
  skinSurface(bandEdge, '#617f76', metalFinish)
  for (const side of [-1, 1]) {
    part('developerArms')
    // Keep the cushion inside the outer cup, in the same frame as its shells.
    const cushion = Array.from({ length: 17 }, (_, j) => {
      const a = Math.PI * (j / 16 - 0.5),
        ring = Math.cos(a)
      return Array.from({ length: 32 }, (_, k) => {
        const b = (tau * k) / 32
        return head([
          side * 0.245 + 0.055 * ring * Math.cos(b),
          0.002 + 0.113 * Math.sin(a),
          0.028 + 0.085 * ring * Math.sin(b),
        ])
      })
    })
    skinSurface(cushion, '#253334')
    // A single rounded shell joins the cushion with no stacked end caps.
    const shellProfile = [
      [0.26, 0],
      [0.263, 0.067],
      [0.271, 0.09],
      [0.281, 0.097],
      [0.29, 0.096],
      [0.301, 0.087],
      [0.308, 0.066],
      [0.311, 0.052],
    ]
    const cupRing = ([x, r, depth = r * 0.91]) =>
      Array.from({ length: 40 }, (_, k) => {
        const a = (tau * k) / 40
        return head([side * x, r * Math.cos(a), 0.028 - side * depth * Math.sin(a)])
      })
    const shell = shellProfile.map(cupRing)
    skinSurface(shell, '#41665f', metalFinish)
    const trim = cupRing([0.314, 0.048, 0.044])
    const inset = cupRing([0.315, 0.04, 0.037])
    skinSurface([shell.at(-1), trim, inset], '#cb9d63', metalFinish)
    skinSurface([inset, cupRing([0.316, 0.035]), cupRing([0.318, 0])], '#24423f', metalFinish)
    // Three brass bars are inlaid flush with the centre of the earcup.
    for (const i of [-1, 0, 1]) {
      const h = i === 0 ? 0.022 : 0.012
      const point = (y, z) => head([0.319 * side, y, 0.028 + i * 0.014 + z])
      const left = point(-h, -0.0035)
      const right = point(h, 0.0035)
      tri([left, point(h, -0.0035), right], '#dbb785')
      tri([left, right, point(-h, 0.0035)], '#dbb785')
    }
    const hinge = head([0.287 * side, 0.079, 0.055])
    tube(head([0.251 * side, 0.144, 0.036]), hinge, 0.016, 0.015, '#668981')
    tube(hinge, head([0.304 * side, 0.079, 0.055]), 0.017, 0.015, '#d8af79')

    part('typingHand', { side })
    const { handPoint, cuff } = wrists.get(side)
    emitCloth(sleeveFaces.get(side))
    skinSurface(cuff, '#ae5636', [-4, -1])
    // The finger bases follow the knuckle arch, with a shorter little-finger
    // edge. Across the palm, the heel pads sit either side of a shallow hollow.
    const fingers = [
      { x: -0.059, z: -0.111, length: 0.114, w: 0.02, spread: -0.009 },
      { x: -0.018, z: -0.12, length: 0.124, w: 0.021, spread: -0.002 },
      { x: 0.023, z: -0.113, length: 0.114, w: 0.019, spread: 0.005 },
      { x: 0.06, z: -0.096, length: 0.094, w: 0.016, spread: 0.01 },
    ]
    const count = cuff[0].length * 2,
      half = count / 2,
      span = half / 4
    const gauss = (x) => Math.exp(-x * x)
    const stations = [
      [0.014, 0.055, 0.037, 1.405, 0],
      [-0.009, 0.066, 0.034, 1.411, -0.002],
      [-0.031, 0.077, 0.032, 1.417, -0.004],
      [-0.066, 0.084, 0.03, 1.423, -0.003],
      [-0.086, 0.083, 0.027, 1.427, -0.001],
      [0, 0.081, 0.022, 1.429, 0],
    ]
    const palmRows = stations.map(([z, w, h, y, shift], row) =>
      Array.from({ length: count }, (_, i) => {
        if (row === 0) {
          const rim = cuff.at(-1),
            k = Math.floor(i / 2)
          return i % 2 ? rim[k].map((v, j) => (v + rim[(k + 1) % rim.length][j]) / 2) : rim[k]
        }
        const a = (tau * i) / count,
          u = Math.cos(a),
          v = side * Math.sin(a)
        const s = Math.min(i, count - i) / half,
          last = row === stations.length - 1
        const spread = last ? 1 : row === 4 ? 0.5 : row === 3 ? 0.18 : 0
        const x = shift + w * (u * (1 - spread) + (1 - 2 * s) * spread)
        const knuckle = Math.sin(Math.PI * ((s * 4) % 1))
        const arch = -0.094 - 0.023 * Math.sin(Math.PI * s) - 0.014 * s + 0.009 * (1 - knuckle) ** 2
        const depth = last ? arch : z + 0.01 * spread * (1 - knuckle)
        const pad =
          0.009 * gauss((x + 0.046) / 0.029) +
          0.005 * gauss((x - 0.053) / 0.022) -
          0.006 * gauss(x / 0.03)
        const dorsal = 0.005 * knuckle * spread + 0.003 * gauss((x + 0.012) / 0.048)
        const thickness = last
          ? 0.014 * Math.abs(v) ** 0.48 + 0.007 * knuckle
          : h * Math.abs(v) ** 0.76
        return handPoint(
          x,
          y + Math.sign(v) * (thickness + Math.abs(v) * (v > 0 ? dorsal : pad)),
          depth,
        )
      }),
    )
    const palmFaces = [],
      thumbFaces = [],
      handNormals = new Map(),
      flex = new Map()
    const inner = half - 6,
      outer = half + 6
    // Start the thumb at an opening in the palm. The proximal pad and web
    // share its boundary; flex increases toward the interphalangeal joint.
    const web = []
    for (let i = outer; i > inner; i--) web.push(palmRows[1][i])
    for (let j = 1; j < 3; j++) web.push(palmRows[j][inner])
    for (let i = inner; i < outer; i++) web.push(palmRows[3][i])
    for (let j = 3; j > 1; j--) web.push(palmRows[j][outer])
    const rounded = web.map((p, i) =>
      p.map(
        (v, k) =>
          0.6 * v +
          0.2 * (web[(i + web.length - 1) % web.length][k] + web[(i + 1) % web.length][k]),
      ),
    )
    web.forEach((p, i) => p.splice(0, 3, ...rounded[i]))
    for (let j = 0; j < palmRows.length - 1; j++)
      for (let i = 0; i < count; i++) {
        if (j >= 1 && j < 3 && i >= inner && i < outer) continue
        const k = (i + 1) % count
        addQuad(
          palmFaces,
          handNormals,
          palmRows[j][i],
          palmRows[j + 1][i],
          palmRows[j + 1][k],
          palmRows[j][k],
        )
      }
    const thumb = [
      [-0.095, 1.417, -0.051, 0.031, 0.024, 0.07],
      [-0.104, 1.413, -0.066, 0.026, 0.022, 0.19],
      [-0.113, 1.408, -0.088, 0.022, 0.02, 0.39],
      [-0.115, 1.404, -0.108, 0.02, 0.018, 0.65],
      [-0.113, 1.402, -0.124, 0.018, 0.016, 0.86],
      [-0.11, 1.403, -0.136, 0.012, 0.011, 0.97],
      [-0.109, 1.403, -0.14, 0.003, 0.003, 1],
    ]
    const centers = thumb.map(([x, y, z]) => handPoint(x, y, z))
    const rootCenter = web[0].map((_, k) => web.reduce((sum, p) => sum + p[k], 0) / web.length)
    let previous = web,
      phase
    for (let j = 0; j < thumb.length; j++) {
      const tangent = unit(
        diff(centers[Math.min(j + 1, thumb.length - 1)], j ? centers[j - 1] : rootCenter),
      )
      const across = unit(cross([0, 1, 0], tangent)),
        up = cross(tangent, across)
      if (j === 0) {
        const corner = diff(web[0], rootCenter)
        const dot = (v) => v.reduce((sum, n, k) => sum + n * corner[k], 0)
        phase = Math.atan2(dot(up) / thumb[j][4], dot(across) / thumb[j][3])
      }
      const ring = web.map((_, i) => {
        const a = phase + (i * tau) / web.length
        const p = centers[j].map(
          (v, k) => v + thumb[j][3] * Math.cos(a) * across[k] + thumb[j][4] * Math.sin(a) * up[k],
        )
        flex.set(p, thumb[j][5])
        return p
      })
      for (let i = 0; i < web.length; i++) {
        const k = (i + 1) % web.length
        addQuad(thumbFaces, handNormals, previous[i], previous[k], ring[k], ring[i])
      }
      previous = ring
    }
    for (let k = 1; k < previous.length - 1; k++) {
      const points = [previous[0], previous[k], previous[k + 1]]
      thumbFaces.push(points)
    }
    const knuckles = palmRows.at(-1)
    const digits = fingers.map(({ x, z, length, w, spread }, finger) => {
      const first = (3 - finger) * span,
        end = first + span
      const root = knuckles.slice(first, end + 1)
      for (let i = end; i >= first; i--) {
        if (i !== 0 && i !== half) root.push(knuckles[count - i])
      }
      const faces = []
      let previous = root
      const point = (t, y) => handPoint(x + spread * t, y, z - length * t)
      // Joint and pad radii vary along the two bent phalanges and fingertip.
      const sections = [
        [0.13, 1.432, 1.04, 0.83],
        [0.29, 1.441, 0.98, 0.81],
        [0.43, 1.444, 1, 0.83],
        [0.55, 1.44, 0.89, 0.74],
        [0.71, 1.429, 0.85, 0.72],
        [0.83, 1.42, 0.79, 0.69],
        [0.92, 1.416, 0.75, 0.66],
        [0.97, 1.414, 0.6, 0.52],
        [1, 1.414, 0.16, 0.2],
      ]
      for (const [t, y, width, height] of sections) {
        const ring = root.map((_, i) => {
          const a = (tau * (i + (first === 0 ? 0 : 0.5))) / root.length
          const p = handPoint(
            x + spread * t + w * width * Math.cos(a),
            y + side * w * height * Math.sin(a),
            z - length * t,
          )
          flex.set(p, t * t * (3 - 2 * t))
          return p
        })
        for (let i = 0; i < root.length; i++) {
          const k = (i + 1) % root.length
          addQuad(faces, handNormals, previous[i], ring[i], ring[k], previous[k])
        }
        previous = ring
      }
      for (let k = 1; k < previous.length - 1; k++)
        faces.push([previous[0], previous[k + 1], previous[k]])
      return { faces, tip: point(1, 1.414), nail: point(0.85, 1.432), width: w }
    })
    for (const [p, n] of handNormals) handNormals.set(p, unit(n))
    function emitHand(faces) {
      for (const points of faces)
        tri(
          points,
          skin,
          points.map((p) => handNormals.get(p)),
          null,
          points.map((p) => flex.get(p) || 0),
        )
    }
    emitHand(palmFaces)
    digits.forEach(({ faces, tip, nail, width }, finger) => {
      part('typingFinger', { side, finger, tip })
      emitHand(faces)
      oval(...nail, 0.49 * width, 0.002, 0.012, '#d9a68b', 0.94, -0.48)
    })
    part('typingFinger', { side, finger: 4, tip: centers.at(-1) })
    emitHand(thumbFaces)
    oval(...handPoint(-0.113, 1.418, -0.119), 0.012, 0.003, 0.014, '#dfac91', 0.85)
  }
}
