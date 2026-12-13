import { buildFloorObjects } from './floorObjects'
import { buildSleepingCat } from './sleepingCat'
import { buildCurtains, rug } from './studioFabrics'
import { keyboardKeys } from './keyboardLayout'
import { buildChair } from './studioChair'
import { buildDeveloper } from './developerFigure'
import { buildTaskLamp } from './taskLamp'
import { bookSpines, drinkSurface, globeCenter, objects, shelfTop } from './studioObjects'

// Coordinates are in room units. Y is up and the two open walls face +X and +Z.
const TAU = 2 * Math.PI
const sub = (a, b) => a.map((v, i) => v - b[i])
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (v) => v.map((n) => n / (Math.hypot(...v) || 1))
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

export const clockCenter = [-0.34, 3.48, -2.17]

export function studioModel(parts = []) {
  const vertices = []
  // Negative U values distinguish untextured finishes in the lighting shader.
  const matte = [-1, -1], enamel = [-3, -1], cloth = [-4, -1]
  const finishes = {
    lamp: enamel, cup: enamel, mouse: enamel, chair: cloth, developer: cloth,
    cat: cloth, catEar: cloth, curtain: cloth, globe: [-5, -1],
  }
  let finish = matte
  function part(kind, details) {
    if (parts.length) parts[parts.length - 1].end = vertices.length
    finish = finishes[kind] ?? matte
    parts.push({ kind, start: vertices.length, end: vertices.length, ...details })
  }
  const colors = new Map()
  function tri(points, color, normals, uvs, movement = [0, 0, 0]) {
    if (!colors.has(color)) colors.set(color, rgb(color))
    const flat = normals ? null : unit(cross(sub(points[1], points[0]), sub(points[2], points[0])))
    points.forEach((p, i) =>
      vertices.push(
        ...p,
        ...(normals?.[i] || flat),
        ...colors.get(color),
        ...(uvs?.[i] || finish),
        movement[i],
      ),
    )
  }
  function quad(a, b, c, d, color, uv) {
    tri([a, b, c], color, null, uv && [uv[0], uv[1], uv[2]])
    tri([a, c, d], color, null, uv && [uv[0], uv[2], uv[3]])
  }
  function box(x, y, z, w, h, d, color, uv) {
    const points = Array.from({ length: 8 }, (_, i) => [
      x + (i & 1 ? w : -w) / 2,
      y + (i & 2 ? h : -h) / 2,
      z + (i & 4 ? d : -d) / 2,
    ])
    for (const face of [
      [4, 5, 7, 6],
      [1, 0, 2, 3],
      [5, 1, 3, 7],
      [0, 4, 6, 2],
      [6, 7, 3, 2],
      [0, 1, 5, 4],
    ]) {
      quad(...face.map((i) => points[i]), color, uv)
    }
  }
  // Horizontal rounded sections can taper independently: useful for moulded
  // shells, keycaps and garments with a distinct waist and shoulders.
  function shell(x, z, sections, color, topRegion) {
    let previous
    for (const [y, w, d, r, shift = 0] of sections) {
      const ring = []
      for (let corner = 0; corner < 4; corner++) {
        const cx = (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - r)
        const cz = (corner < 2 ? 1 : -1) * (d / 2 - r)
        for (let k = 0; k <= 4; k++) {
          const angle = ((corner + k / 4) * Math.PI) / 2
          ring.push([x + cx + r * Math.cos(angle), y, z + shift + cz + r * Math.sin(angle)])
        }
      }
      if (previous)
        ring.forEach((point, i) => {
          const j = (i + 1) % ring.length
          quad(previous[i], point, ring[j], previous[j], color)
        })
      previous = ring
    }
    const [, width, depth] = sections.at(-1)
    for (let i = 1; i < previous.length - 1; i++) {
      const points = [previous[0], previous[i + 1], previous[i]]
      const coords =
        topRegion &&
        points.map(([px, , pz]) => [
          (topRegion[0] + ((px - x) / width + 0.5) * topRegion[2]) / 2048,
          (topRegion[1] + ((pz - z) / depth + 0.5) * topRegion[3]) / 2048,
        ])
      tri(points, color, null, coords)
    }
  }
  function oval(x, y, z, rx, ry, rz, color, motion = 0, tilt = 0) {
    const rotate = ([a, b, c]) => [
      a,
      b * Math.cos(tilt) - c * Math.sin(tilt),
      b * Math.sin(tilt) + c * Math.cos(tilt),
    ]
    function point(i, j) {
      const phi = (TAU * i) / 18,
        lat = Math.PI * (j / 12 - 0.5)
      const n = [Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)]
      const off = rotate([rx * n[0], ry * n[1], rz * n[2]])
      return [[x + off[0], y + off[1], z + off[2]], unit(rotate([n[0] / rx, n[1] / ry, n[2] / rz]))]
    }
    const rings = Array.from({ length: 13 }, (_, j) =>
      Array.from({ length: 19 }, (_, i) => point(i, j)),
    )
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 18; i++) {
        const a = rings[j][i],
          b = rings[j][i + 1],
          c = rings[j + 1][i + 1],
          d = rings[j + 1][i]
        for (const face of [
          [a, b, c],
          [a, c, d],
        ])
          tri(
            face.map((v) => v[0]),
            color,
            face.map((v) => v[1]),
            null,
            [motion, motion, motion],
          )
      }
  }
  function tube(a, b, r1, r2, color, moveA = 0, moveB = 0) {
    const axis = unit(sub(b, a)),
      u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
      v = cross(axis, u)
    function rim(p, r, i) {
      const theta = (i * TAU) / 18
      const n = u.map((val, k) => val * Math.cos(theta) + v[k] * Math.sin(theta))
      return [p.map((val, k) => val + r * n[k]), n]
    }
    for (let i = 0; i < 18; i++) {
      const lo = rim(a, r1, i),
        hi = rim(b, r2, i),
        nextLo = rim(a, r1, i + 1),
        nextHi = rim(b, r2, i + 1)
      tri([lo[0], nextLo[0], hi[0]], color, [lo[1], nextLo[1], hi[1]], null, [moveA, moveA, moveB])
      tri([hi[0], nextLo[0], nextHi[0]], color, [hi[1], nextLo[1], nextHi[1]], null, [
        moveB,
        moveA,
        moveB,
      ])
      tri([b, hi[0], nextHi[0]], color, [axis, axis, axis], null, [moveB, moveB, moveB])
      const neg = axis.map((n) => -n)
      tri([a, nextLo[0], lo[0]], color, [neg, neg, neg], null, [moveA, moveA, moveA])
    }
  }
  const uv = (x, y, w, h) =>
    [
      [x, y + h],
      [x + w, y + h],
      [x + w, y],
      [x, y],
    ].map((p) => p.map((n) => n / 2048))
  const wood = '#bb8157',
    edge = '#98613f',
    baseboard = '#bcb7aa',
    charcoal = '#313d43',
    cream = '#f0dbc1'
  const keyboardCase = '#babdb9'
  // Continue the floor and walls past the camera so the viewport is inside the room.
  // At minimum pitch, the bottom corners can meet the floor over 50 units away.
  const roomEnd = 80,
    wallHeight = 40
  for (let x = -3; x < roomEnd; x += 6)
    for (let z = -2.25; z < roomEnd; z += 4.5) {
      quad(
        [x, 0.03, z + 4.5],
        [x + 6, 0.03, z + 4.5],
        [x + 6, 0.03, z],
        [x, 0.03, z],
        '#ffffff',
        uv(32, 684, 960, 768),
      )
    }
  // The pile compresses a little beneath the wheels and the slippers.
  shell(
    rug.x, rug.z,
    [
      [0.03, rug.width, rug.depth, 0.155],
      [0.039, rug.width, rug.depth, 0.155],
      [0.03 + rug.thickness, rug.width - 0.012, rug.depth - 0.012, 0.149],
    ],
    '#948270',
    rug.patch,
  )
  // Negative V distinguishes plaster from the other untextured surfaces.
  const plasterColor = '#f2e8d8'
  const wallFinishUV = Array(4).fill([-1, -2])
  box(
    (roomEnd - 3.1) / 2,
    wallHeight / 2,
    -2.28,
    roomEnd + 3.1,
    wallHeight,
    0.13,
    plasterColor,
    wallFinishUV,
  )
  // Build the side wall around the opening so the glass can sit inside the reveal.
  function sideWall(bottom, top, left, right) {
    box(
      -3.04,
      (bottom + top) / 2,
      (left + right) / 2,
      0.13,
      top - bottom,
      right - left,
      '#b4cdbd',
      wallFinishUV,
    )
  }
  sideWall(0, wallHeight, -2.5, -1.46)
  sideWall(0, wallHeight, 1.3, roomEnd)
  sideWall(0, 1.08, -1.46, 1.3)
  sideWall(3.16, wallHeight, -1.46, 1.3)
  // Sweep one profile around the inside corner. Both runs share their mitre vertices.
  const wallX = -3.04 + 0.13 / 2,
    wallZ = -2.28 + 0.13 / 2
  const trimProfile = [
    [0.03, 0.075],
    [0.24, 0.075],
    [0.255, 0.06],
    [0.255, 0],
  ]
  for (let i = 1; i < trimProfile.length; i++) {
    const [low, depth] = trimProfile[i - 1],
      [high, nextDepth] = trimProfile[i]
    const corner = [wallX + depth, low, wallZ + depth]
    const nextCorner = [wallX + nextDepth, high, wallZ + nextDepth]
    quad(
      corner,
      [roomEnd, low, corner[2]],
      [roomEnd, high, nextCorner[2]],
      nextCorner,
      baseboard,
      wallFinishUV,
    )
    quad(
      [corner[0], low, roomEnd],
      corner,
      nextCorner,
      [nextCorner[0], high, roomEnd],
      baseboard,
      wallFinishUV,
    )
  }

  function surface(key, texture) {
    const { x, y, z, width, height } = objects[key]
    const l = x - width / 2,
      r = x + width / 2,
      top = y + height / 2,
      bottom = y - height / 2
    quad([l, bottom, z], [r, bottom, z], [r, top, z], [l, top, z], '#ffffff', uv(...texture))
  }
  // A shallow painted sill projects into the room, clear of both sliding leaves.
  shell(
    -2.93,
    -0.08,
    [
      [1.015, 0.29, 2.91, 0.025],
      [1.025, 0.31, 2.93, 0.028],
      [1.074, 0.31, 2.93, 0.028],
      [1.08, 0.30, 2.92, 0.025],
    ],
    '#f3f1e4',
  )
  part('window')
  const aluminum = '#dadfd9',
    pullFinish = '#696b68',
    frameWidth = 0.068
  const glassX = -3.075,
    frontX = wallX + 0.014,
    frameX = (glassX + frontX) / 2
  const left = -1.46,
    right = 1.3,
    bottom = 1.08,
    top = 3.16
  quad(
    [glassX, bottom, right],
    [glassX, bottom, left],
    [glassX, top, left],
    [glassX, top, right],
    '#ffffff',
    uv(1080, 0, 940, 640),
  )
  const bevel = 0.012,
    flatWidth = frameWidth - bevel
  for (const z of [left + flatWidth / 2, right - flatWidth / 2]) {
    box(frameX, (bottom + top) / 2, z, frontX - glassX, top - bottom, flatWidth, aluminum)
  }
  for (const y of [bottom + flatWidth / 2, top - flatWidth / 2]) {
    box(
      frameX,
      y,
      (left + right) / 2,
      frontX - glassX,
      flatWidth,
      right - left - 2 * flatWidth,
      aluminum,
    )
  }
  // A continuous chamfer catches light along the inside edge of the frame.
  function frameCorners(x, inset) {
    return [
      [x, bottom + inset, right - inset],
      [x, bottom + inset, left + inset],
      [x, top - inset, left + inset],
      [x, top - inset, right - inset],
    ]
  }
  const faceEdge = frameCorners(frontX, flatWidth),
    trackEdge = frameCorners(frontX - bevel, frameWidth)
  const recessEdge = frameCorners(glassX, frameWidth)
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    quad(faceEdge[i], faceEdge[next], trackEdge[next], trackEdge[i], '#bcbcb7')
    quad(trackEdge[i], trackEdge[next], recessEdge[next], recessEdge[i], aluminum)
  }
  const innerLeft = left + frameWidth,
    innerRight = right - frameWidth
  const meetingZ = (left + right) / 2,
    sashWidth = 0.056
  const lowerTrack = bottom + frameWidth,
    upperTrack = top - frameWidth
  const trackInset = 0.012
  // The exposed track and horizontal sash together match the width of a stile.
  const railWidth = sashWidth - trackInset
  const sashDepth = 0.034,
    sealDepth = 0.005
  const frontSashX = frontX - 0.022,
    rearSashX = frontSashX - sashDepth - sealDepth
  for (const x of [rearSashX, frontSashX]) {
    for (const y of [lowerTrack, upperTrack]) {
      box(x, y, meetingZ, 0.032, 2 * trackInset, innerRight - innerLeft, '#797c79')
    }
  }
  function slidingSash(x, start, end, color) {
    const low = lowerTrack + trackInset,
      high = upperTrack - trackInset
    for (const z of [start + sashWidth / 2, end - sashWidth / 2]) {
      box(x, (low + high) / 2, z, sashDepth, high - low, sashWidth, color)
    }
    for (const y of [low + railWidth / 2, high - railWidth / 2]) {
      box(x, y, (start + end) / 2, sashDepth, railWidth, end - start - 2 * sashWidth, color)
    }
  }
  const jambInset = 0.006,
    sashStart = meetingZ - sashWidth / 2
  slidingSash(rearSashX, innerLeft - jambInset, meetingZ + sashWidth / 2, '#979a96')
  // A continuous seal bridges the two meeting stiles when the sash is shut.
  box(
    (frontSashX + rearSashX) / 2,
    (bottom + top) / 2,
    meetingZ,
    sealDepth,
    upperTrack - lowerTrack - 2 * trackInset,
    sashWidth - 0.004,
    '#666963',
  )
  part('windowSash', { travel: innerLeft - jambInset - sashStart })
  slidingSash(frontSashX, sashStart, innerRight + jambInset, '#c0c1bc')

  // The pull stands clear of the room-side meeting stile for finger clearance.
  const pullZ = sashStart + sashWidth / 2,
    pullY = 2.04
  for (const y of [pullY - 0.088, pullY + 0.088]) {
    box(frontSashX + 0.041, y, pullZ, 0.05, 0.028, 0.035, pullFinish)
  }
  shell(
    frontSashX + 0.07,
    pullZ,
    [
      [pullY - 0.104, 0.019, 0.029, 0.008],
      [pullY - 0.098, 0.029, 0.039, 0.012],
      [pullY + 0.098, 0.029, 0.039, 0.012],
      [pullY + 0.104, 0.019, 0.029, 0.008],
    ],
    pullFinish,
  )

  buildCurtains({ part, tube, oval, tri })
  // Box frame with a recessed print, paper mat and separate timber rails.
  part('print')
  const artX = -2.165, artY = 3.075
  box(artX, artY, -2.194, 1.01, 0.79, 0.042, '#f6eee0')
  for (const sign of [-1, 1]) {
    box(artX, artY + sign * 0.406, -2.176, 1.066, 0.028, 0.078, '#795438')
    box(artX + sign * 0.519, artY, -2.176, 0.028, 0.784, 0.078, '#885f3b')
  }
  quad(
    [artX - 0.432, artY - 0.311, -2.172],
    [artX + 0.432, artY - 0.311, -2.172],
    [artX + 0.432, artY + 0.311, -2.172],
    [artX - 0.432, artY + 0.311, -2.172],
    '#ffffff',
    uv(1090, 1014, 316, 228),
  )

  part('clock')
  const [clockX, clockY, clockZ] = clockCenter
  const bezel = [
    [-0.045, 0.285, '#34463f'],
    [-0.026, 0.298, '#3c544c'],
    [0.036, 0.298, '#466157'],
    [0.05, 0.289, '#658477'],
    [0.05, 0.264, '#446057'],
    [0.045, 0.258, '#d3af70'],
    [0.04, 0.254, '#89734e'],
  ]
  for (let i = 0; i < 80; i++) {
    const onRim = (k, [z, r]) => [
      clockX + r * Math.cos(k * TAU / 80),
      clockY + r * Math.sin(k * TAU / 80),
      clockZ + z,
    ]
    for (let j = 1; j < bezel.length; j++) {
      const a = bezel[j - 1], b = bezel[j]
      quad(onRim(i, a), onRim(i + 1, a), onRim(i + 1, b), onRim(i, b), b[2])
    }
    tri([[clockX, clockY, clockZ + 0.04], onRim(i, bezel.at(-1)), onRim(i + 1, bezel.at(-1))], '#fff8e6')
  }
  for (let i = 0; i < 60; i++) {
    const angle = (i * TAU) / 60,
      hour = i % 5 === 0
    const length = i % 15 === 0 ? 0.035 : hour ? 0.025 : 0.011
    const halfWidth = hour ? 0.0045 : 0.0018
    const point = (r, w) => [
      clockX + r * Math.sin(angle) + w * Math.cos(angle),
      clockY + r * Math.cos(angle) - w * Math.sin(angle),
      clockZ + 0.045,
    ]
    quad(
      point(0.231, -halfWidth),
      point(0.231 - length, -halfWidth),
      point(0.231 - length, halfWidth),
      point(0.231, halfWidth),
      hour ? '#505d56' : '#948e7f',
    )
  }

  part('shelf')
  // Shelves, books and a trailing houseplant furnish the back wall.
  shell(1.61, -1.99, [
    [shelfTop - 0.095, 1.88, 0.42, 0.039],
    [shelfTop - 0.085, 1.9, 0.45, 0.041],
    [shelfTop - 0.011, 1.9, 0.45, 0.041],
    [shelfTop, 1.88, 0.43, 0.039],
  ], wood)
  box(1.61, shelfTop - 0.1, -1.92, 1.71, 0.013, 0.045, '#f6e7c7')
  for (const x of [1.06, 2.37]) {
    box(x, shelfTop - 0.205, -2.192, 0.064, 0.22, 0.046, charcoal)
    box(x, shelfTop - 0.114, -2.028, 0.064, 0.038, 0.338, charcoal)
    tube([x, shelfTop - 0.287, -2.178], [x, shelfTop - 0.124, -1.918], 0.014, 0.014, charcoal)
  }
  const [gx, gy, gz] = globeCenter
  tube([gx, shelfTop, gz], [gx, shelfTop + 0.043, gz], 0.124, 0.11, '#80563a')
  tube([gx, shelfTop + 0.043, gz], [gx, shelfTop + 0.065, gz], 0.104, 0.096, '#c29962')
  part('globe')
  oval(gx, gy, gz, 0.157, 0.157, 0.157, '#fff0cf')
  bookSpines.forEach(({ color, x, height: h, width, z }, i) => {
    part('book', { note: i })
    const y = shelfTop + h / 2
    box(x, y, -2, 0.099, h - 0.018, 0.218, '#dfcfaf')
    for (const offset of [-0.053, 0.053]) box(x + offset, y, -2, 0.012, h, 0.24, color)
    box(x, y, z - 0.01, width, h, 0.018, color)
    box(x, shelfTop + 0.043, z, 0.079, 0.012, 0.004, cream)
    for (let k = 0; k < 2; k++)
      box(x, shelfTop + h - 0.047 - 0.018 * k, z, 0.083 - 0.023 * k, 0.006, 0.004, cream)
  })
  function planter(x, y, z, r, h, color) {
    tube([x, y, z], [x, y + 0.94 * h, z], r * 0.76, r, color)
    const soilY = y + h * 0.94 + 0.001
    tube([x, soilY, z], [x, soilY + 0.002, z], r * 0.91, r * 0.91, '#504336')
    for (let i = 0; i < 32; i++) {
      const at = (k, radius, height) => [
        x + radius * Math.cos((k * TAU) / 32),
        height,
        z + radius * Math.sin((k * TAU) / 32),
      ]
      const lip = [
        [r, y + 0.94 * h],
        [r * 1.015, y + h],
        [r * 0.9, y + h],
        [r * 0.9, soilY],
      ]
      for (let j = 1; j < lip.length; j++) {
        quad(
          at(i, ...lip[j - 1]),
          at(i, ...lip[j]),
          at(i + 1, ...lip[j]),
          at(i + 1, ...lip[j - 1]),
          color,
        )
      }
    }
    return soilY + 0.003
  }
  // Shape each blade around a curved midrib, with cupped sides and a turned tip.
  function leaf(base, angle, length, width, rise, droop, tilt, color) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    let previous
    for (let j = 0; j <= 10; j++) {
      const t = j / 10
      const half = width * Math.sin(Math.PI * t) ** 0.78 * (1.18 - 0.45 * t)
      const bend = 0.13 * length * t * t
      const mid = [
        base[0] + dx * length * t - dz * bend,
        base[1] + rise * t - droop * t * t,
        base[2] + dz * length * t + dx * bend,
      ]
      const row = [-1, -0.45, 0, 0.45, 1].map((u) => [
        mid[0] - dz * half * u,
        mid[1] + half * (u * tilt - 0.26 * u * u),
        mid[2] + dx * half * u,
      ])
      if (previous)
        for (let k = 0; k < 4; k++) quad(previous[k], previous[k + 1], row[k + 1], row[k], color)
      previous = row
    }
  }

  // Pothos vines rest on the front lip before hanging down past the shelf.
  part('pot')
  const shelfSoil = planter(2.17, shelfTop, -1.98, 0.155, 0.22, '#e8d4ae')
  const vineGreens = ['#708b53', '#527447', '#80935c', '#5e804e']
  part('leaves')
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      height = 0.07 + 0.045 * Math.sin(i * 1.8)
    const root = [2.17 + 0.035 * Math.cos(a), shelfSoil, -1.98 + 0.035 * Math.sin(a)]
    const petiole = [root[0] + 0.042 * Math.cos(a), root[1] + height, root[2] + 0.042 * Math.sin(a)]
    tube(root, petiole, 0.005, 0.003, '#66804e')
    leaf(petiole, a, 0.117, 0.054, 0.052, 0.079, 0.35 * Math.cos(a), vineGreens[i % 4])
  }
  for (let v = 0; v < 4; v++) {
    const direction = [0.7, 2.15, 1.38, -0.35][v]
    const count = [13, 9, 7, 4][v]
    let node = [2.17, shelfSoil, -1.98]
    for (let j = 1; j <= count; j++) {
      const reach = 0.092 * Math.min(j, 3) + 0.017 * Math.max(0, j - 3)
      const next = [
        2.17 + Math.cos(direction) * reach + 0.019 * Math.sin(j * 0.81 + v),
        shelfSoil + 0.068 * Math.sin((Math.min(j, 3) * Math.PI) / 3) - 0.063 * Math.max(0, j - 3),
        -1.98 + Math.sin(direction) * reach,
      ]
      tube(node, next, 0.006, 0.005, '#66804e')
      const angle = direction + (j % 2 ? 1 : -1) * (0.76 + 0.14 * Math.sin(j + v))
      const size = 1 - 0.032 * j
      leaf(
        next,
        angle,
        0.128 * size,
        0.059 * size,
        0.055,
        0.115 * size,
        0.38 * Math.sin(j + v),
        vineGreens[(j + v) % 4],
      )
      node = next
    }
  }

  // A bird of paradise in a glazed planter beside the window. Shape each
  // blade around its rising stem, folding the sides away from the midrib.
  part('windowPlant')
  const plantX = -2.48, plantZ = 0.84
  tube([plantX, 0.03, plantZ], [plantX, 0.064, plantZ], 0.206, 0.225, '#af7354')
  tube([plantX, 0.064, plantZ], [plantX, 0.087, plantZ], 0.225, 0.224, '#c08a69')
  const soil = planter(plantX, 0.087, plantZ, 0.243, 0.39, '#f1e4cf')
  const greens = ['#407554', '#699554', '#42764e', '#568b5b', '#32694b']
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a)
    const height = 0.26 + 0.038 * i + 0.04 * Math.cos(4 * a)
    const reach = 0.23 - 0.012 * i
    const root = [plantX + 0.057 * dx, soil, plantZ + 0.057 * dz]
    const stem = [plantX + reach * dx, soil + height, plantZ + reach * dz]
    tube(root, stem, 0.013, 0.006, '#627a3b')
    const length = 0.30 + 0.065 * Math.sin(i * 1.6)
    const rise = 0.25 + 0.022 * i
    const drop = 0.43 - 0.018 * i
    const tilt = 0.64 * Math.sin(a + 0.9)
    const color = greens[i % greens.length]
    const rows = Array.from({ length: 17 }, (_, j) => {
      const t = j / 16, s = Math.sin(Math.PI * t)
      const width = 0.105 * s ** 0.72 * (1.15 - 0.22 * t)
      const offset = length * t, bend = 0.055 * t * t
      return [-1, -0.58, -0.05, 0.05, 0.58, 1].map((u) => {
        const across = u * width
        const curl = 0.01 * s * Math.sin(17 * t + a) * u ** 3
        return [
          stem[0] + offset * dx - (bend + across) * dz,
          stem[1] + rise * t - drop * t * t + across * tilt - 0.31 * Math.abs(across) + curl,
          stem[2] + offset * dz + (bend + across) * dx,
        ]
      })
    })
    for (let j = 1; j < rows.length; j++) {
      const from = rows[j - 1], to = rows[j]
      for (let k = 0; k < 5; k++)
        quad(from[k], from[k + 1], to[k + 1], to[k], k === 2 ? '#98ad62' : color)
    }
  }

  part('desk')
  // A broad wooden desk, trestles, drawer cabinet, keyboard and mug.
  shell(
    0.12,
    -0.98,
    [
      [1.145, 4.7, 1.69, 0.075],
      [1.17, 4.75, 1.74, 0.08],
      [1.28, 4.75, 1.74, 0.08],
      [1.295, 4.72, 1.71, 0.07],
    ],
    wood,
  )
  quad(
    [-2.2, 1.296, -0.16],
    [2.44, 1.296, -0.16],
    [2.44, 1.296, -1.8],
    [-2.2, 1.296, -1.8],
    '#ffffff',
    uv(0, 1480, 1000, 480),
  )
  shell(
    -0.02,
    -0.57,
    [
      [1.298, 2.57, 0.83, 0.08],
      [1.306, 2.56, 0.82, 0.08],
    ],
    '#435458',
    [1080, 710, 896, 287],
  )
  box(0.12, 1.14, -0.98, 4.65, 0.06, 1.65, edge)
  for (const z of [-1.66, -0.32]) box(-1.97, 0.58, z, 0.15, 1.15, 0.15, charcoal)
  for (const x of [1.415, 2.225]) box(x, 0.59, -0.98, 0.04, 1.14, 1.34, '#ad9f8c')
  box(1.82, 0.59, -1.63, 0.78, 1.14, 0.04, '#816f5f')
  box(1.82, 0.073, -0.98, 0.81, 0.106, 1.34, '#ad9f8c')
  // Fixed dividers back the reveals between drawer fronts right up to their rear face.
  for (let i = 0; i < 2; i++) box(1.82, 0.45 + i * 0.34, -0.98, 0.78, 0.046, 1.34, '#816f5f')
  for (let i = 0; i < 3; i++) {
    part('drawer')
    const trayY = 0.26 + i * 0.34
    const floor = trayY - 0.025
    box(1.82, floor - 0.015, -0.82, 0.72, 0.03, 1.04, '#987e64')
    for (const side of [-1, 1])
      box(1.82 + side * 0.35, floor + 0.034, -0.82, 0.023, 0.068, 1.04, '#93775d')
    box(1.82, floor + 0.034, -1.33, 0.68, 0.068, 0.02, '#93775d')
    if (i === 2) {
      // Clothbound notebook, page edges, elastic closure and a sharpened pencil.
      box(1.68, floor + 0.04, -0.89, 0.31, 0.08, 0.42, '#476e67')
      box(1.686, floor + 0.04, -0.886, 0.302, 0.054, 0.416, '#e4d8bd')
      box(1.78, floor + 0.081, -0.89, 0.024, 0.006, 0.42, '#283e3d')
      tube([1.91, floor + 0.018, -0.69], [1.99, floor + 0.018, -1.04], 0.018, 0.018, '#ce9745')
      tube([1.99, floor + 0.018, -1.04], [2.0, floor + 0.018, -1.08], 0.018, 0.003, '#d5b48a')
    } else if (i === 1) {
      // Coiled charging cable with a plug and a separate USB stick.
      const cablePoint = (t) => [
        1.7 + 0.132 * Math.cos(t),
        floor + 0.015 + 0.003 * t,
        -0.91 + 0.116 * Math.sin(t),
      ]
      for (let j = 0; j < 24; j++)
        tube(cablePoint((j * TAU) / 16), cablePoint(((j + 1) * TAU) / 16), 0.012, 0.012, '#e2ddce')
      const end = cablePoint(1.5 * TAU)
      tube(end, [1.58, end[1], -0.72], 0.012, 0.012, '#e2ddce')
      box(1.58, end[1], -0.7, 0.052, 0.033, 0.063, '#c4c7bd')
      box(1.97, floor + 0.029, -0.9, 0.099, 0.058, 0.2, '#ad6349')
      box(1.97, floor + 0.029, -1.025, 0.077, 0.026, 0.05, '#b1b7b3')
    } else {
      // A small driver and three spare batteries with exposed positive terminals.
      tube([1.58, floor + 0.04, -0.71], [1.64, floor + 0.04, -0.91], 0.04, 0.032, '#b96d42')
      tube([1.64, floor + 0.04, -0.91], [1.7, floor + 0.04, -1.11], 0.013, 0.01, '#b5bdba')
      for (const x of [1.84, 1.92, 2.0]) {
        tube([x, floor + 0.032, -0.78], [x, floor + 0.032, -0.94], 0.032, 0.032, '#475b61')
        tube([x, floor + 0.032, -0.94], [x, floor + 0.032, -0.985], 0.032, 0.032, '#c79862')
        tube([x, floor + 0.032, -0.985], [x, floor + 0.032, -0.996], 0.016, 0.016, '#c6cbc3')
      }
    }
    box(1.82, 0.28 + i * 0.34, -0.285, 0.79, 0.31, 0.05, '#d9d1bf')
    const pullY = 0.34 + i * 0.34
    for (const x of [1.71, 1.93]) box(x, pullY, -0.241, 0.025, 0.029, 0.043, '#424b49')
    shell(
      1.82,
      -0.212,
      [
        [pullY - 0.017, 0.258, 0.028, 0.009],
        [pullY - 0.012, 0.266, 0.037, 0.012],
        [pullY + 0.011, 0.266, 0.037, 0.012],
        [pullY + 0.016, 0.258, 0.028, 0.009],
      ],
      charcoal,
    )
  }
  part('project')
  // A bent sheet of aluminum sweeps from the broad foot to the rear hinge.
  shell(
    0.05,
    -1.42,
    [
      [1.297, 0.66, 0.46, 0.035],
      [1.313, 0.68, 0.47, 0.036],
      [1.323, 0.66, 0.45, 0.031],
      [1.33, 0.43, 0.097, 0.022, -0.161],
      [1.36, 0.4, 0.069, 0.019, -0.176],
      [1.42, 0.37, 0.053, 0.015, -0.17],
      [1.73, 0.29, 0.054, 0.015, -0.025],
      [1.81, 0.3, 0.065, 0.018, 0.025],
    ],
    '#b5b9b7',
  )
  // Offset the glass outline in its own plane, including around each corner.
  const rimWidth = 0.043,
    glassRadius = 0.036
  const panelY = (1.52 + 2.879) / 2
  const monitorCase = '#dedede'
  const glass = [],
    outerEdge = [],
    rearLip = [],
    panelBack = []
  for (let corner = 0; corner < 4; corner++) {
    const cx =
      objects.project.x +
      (corner === 0 || corner === 3 ? 1 : -1) * (objects.project.width / 2 + 0.049 - glassRadius)
    const cy = panelY + (corner < 2 ? 1 : -1) * ((2.879 - 1.52) / 2 - glassRadius)
    for (let segment = 0; segment <= 8; segment++) {
      const angle = ((corner + segment / 8) * Math.PI) / 2
      const point = (r, z) => [cx + r * Math.cos(angle), cy + r * Math.sin(angle), z]
      glass.push(point(glassRadius, -1.321))
      outerEdge.push(point(glassRadius + rimWidth, -1.321))
      rearLip.push(point(glassRadius + rimWidth - 0.005, -1.353))
      panelBack.push(point(glassRadius + rimWidth - 0.026, -1.391))
    }
  }
  for (let i = 0; i < glass.length; i++) {
    const j = (i + 1) % glass.length
    tri([[0.05, panelY, -1.321], glass[i], glass[j]], '#171b1d')
    quad(glass[i], outerEdge[i], outerEdge[j], glass[j], monitorCase)
    quad(outerEdge[i], rearLip[i], rearLip[j], outerEdge[j], monitorCase)
    quad(rearLip[i], panelBack[i], panelBack[j], rearLip[j], monitorCase)
    tri([[0.05, panelY, -1.391], panelBack[j], panelBack[i]], monitorCase)
  }
  tube([0.05, 2.848, -1.322], [0.05, 2.848, -1.317], 0.012, 0.011, '#40494e')
  surface('project', [0, 0, 1024, 440])
  part('monitorSwitch')
  const power = objects.monitorSwitch
  tube([power.x, power.y, -1.321], [power.x, power.y, power.z], 0.018, 0.017, '#59605f')
  tube([power.x, power.y, power.z], [power.x, power.y, power.z + 0.002], 0.014, 0.014, '#989f9c')
  part('portrait')
  const portrait = objects.portrait
  const rim = 0.0136
  const halfW = portrait.width / 2 + rim,
    halfH = portrait.height / 2 + rim
  const framePoint = (x, y, depth = 0) => [
    portrait.x + x,
    portrait.y + y,
    portrait.z - y * portrait.rake - depth,
  ]
  const corners = [
    [-halfW, -halfH],
    [halfW, -halfH],
    [halfW, halfH],
    [-halfW, halfH],
  ]
  const front = corners.map(([x, y]) => framePoint(x, y, 0.0016))
  const back = corners.map(([x, y]) => framePoint(x, y, 0.0232))
  quad(...front, '#ad8864')
  quad(...back.slice().reverse(), '#725940')
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    quad(front[i], back[i], back[j], front[j], '#8d7056')
  }
  quad(
    ...corners.map(([x, y]) => framePoint(x - Math.sign(x) * rim, y - Math.sign(y) * rim)),
    '#ffffff',
    uv(1070, 1500, 340, 400),
  )
  // A hinged rear stay and the lower rail form a stable triangle on the desktop.
  for (const dx of [-0.0448, 0.0448]) {
    tube(
      framePoint(dx, 0.052, 0.0232),
      [portrait.x + dx, 1.3024, portrait.z - 0.1312],
      0.0064,
      0.0064,
      '#847561',
    )
  }
  tube(
    [portrait.x - 0.0448, 1.3024, portrait.z - 0.1312],
    [portrait.x + 0.0448, 1.3024, portrait.z - 0.1312],
    0.0064,
    0.0064,
    '#847561',
  )

  part('handheld')
  const handheldRed = '#b85b42'
  const handheld = objects.handheld
  const consoleScale = handheld.width / 0.66
  const depth = handheld.height / consoleScale
  const consoleStart = vertices.length
  // The bottom casting rolls under the lip. A narrow gasket separates the halves.
  shell(
    0,
    0,
    [
      [-0.046, 0.606, depth - 0.038, 0.042],
      [-0.037, 0.646, depth - 0.012, 0.052],
      [-0.023, 0.66, depth, 0.055],
    ],
    handheldRed,
  )
  shell(
    0,
    0,
    [
      [-0.023, 0.66, depth, 0.055],
      [-0.019, 0.657, depth - 0.003, 0.054],
    ],
    '#342f36',
  )
  shell(
    0,
    0,
    [
      [-0.019, 0.658, depth - 0.002, 0.054],
      [-0.009, 0.66, depth, 0.055],
      [0.002, 0.652, depth - 0.008, 0.052],
      [0.008, 0.634, depth - 0.024, 0.047],
    ],
    handheldRed,
  )

  // Smoked cover glass, a printed mask, and a reflective LCD under the glass.
  shell(
    0,
    -0.012,
    [
      [0.0082, 0.381, 0.239, 0.029],
      [0.012, 0.373, 0.231, 0.026],
    ],
    '#5a4a50',
  )
  shell(
    0,
    -0.012,
    [
      [0.012, 0.373, 0.231, 0.026],
      [0.014, 0.368, 0.226, 0.024],
    ],
    '#303a35',
    [1474, 1514, 360, 220],
  )

  // Set the rubber rocker and crowned action buttons into dark sockets.
  tube([-0.244, 0.008, 0], [-0.244, 0.01, 0], 0.061, 0.059, '#805f68')
  tube([-0.244, 0.01, 0], [-0.244, 0.012, 0], 0.052, 0.052, '#565953')
  for (const [w, d] of [
    [0.101, 0.033],
    [0.033, 0.101],
  ]) {
    shell(
      -0.244,
      0,
      [
        [0.012, w, d, 0.006],
        [0.02, w, d, 0.006],
        [0.024, w - 0.006, d - 0.006, 0.005],
      ],
      '#363e3b',
    )
  }
  for (const [x, z] of [
    [0.217, 0.022],
    [0.273, -0.027],
  ]) {
    tube([x, 0.008, z], [x, 0.011, z], 0.03, 0.029, '#72575f')
    tube([x, 0.011, z], [x, 0.018, z], 0.024, 0.024, '#ac9c85')
    tube([x, 0.018, z], [x, 0.024, z], 0.024, 0.021, '#ede0c9')
  }
  for (const x of [-0.033, 0.033]) {
    shell(
      x,
      0.125,
      [
        [0.008, 0.041, 0.014, 0.006],
        [0.011, 0.038, 0.012, 0.005],
      ],
      '#584a51',
    )
  }
  for (let i = 0; i < 4; i++) {
    shell(0.214 + 0.015 * i, 0.085, [[0.0082, 0.007, 0.028, 0.003]], '#5d4953')
  }
  // Charging port on the near edge, visible at a low viewing angle.
  box(0.008, -0.022, depth / 2, 0.064, 0.015, 0.002, '#424943')
  box(0.008, -0.023, depth / 2 + 0.0015, 0.042, 0.003, 0.002, '#989989')
  for (let i = consoleStart; i < vertices.length; i += 12) {
    vertices[i] = handheld.x + vertices[i] * consoleScale
    vertices[i + 1] = handheld.y + vertices[i + 1] * consoleScale
    vertices[i + 2] = handheld.z + vertices[i + 2] * consoleScale
  }

  part('keyboard')
  const pitch = 0.096,
    keyboardLeft = -1.18
  const center = keyboardLeft + 9.2 * pitch,
    keyTop = 1.363
  shell(
    center,
    -0.545,
    [
      [1.306, 1.79, 0.616, 0.035],
      [1.313, 1.827, 0.642, 0.042],
      [1.329, 1.827, 0.642, 0.042],
      [1.335, 1.815, 0.63, 0.039],
    ],
    keyboardCase,
  )
  for (const { row, column, width, color, label, atlasX, atlasY } of keyboardKeys) {
    const x = keyboardLeft + (column + width / 2) * pitch
    const z = -0.797 + row * pitch + (row > 0 ? 0.024 : 0)
    part('key', { label, x, y: keyTop, z })
    const base = width * pitch - 0.009,
      top = base - 0.006
    shell(
      x,
      z,
      [
        [1.335, base, 0.087, 0.011],
        [1.354, base, 0.087, 0.011],
        [keyTop - 0.0005, top, 0.081, 0.01],
      ],
      color,
    )
    const half = top / 2 - 0.005
    quad(
      [x - half, keyTop, z + 0.032],
      [x + half, keyTop, z + 0.032],
      [x + half, keyTop, z - 0.032],
      [x - half, keyTop, z - 0.032],
      '#ffffff',
      uv(atlasX + 1, atlasY + 1, width * 48 - 2, 32),
    )
  }
  part('mouse')
  // A continuous touch surface arches gently toward the palm.
  const mouseX = 0.91,
    mouseZ = -0.49
  function mouseSurface(t, a) {
    const envelope = Math.max(0, Math.sin(t)) ** 0.74
    const x = mouseX + 0.115 * envelope * Math.sin(a)
    const z = mouseZ - 0.19 * Math.cos(t)
    const rise = 0.066 + 0.012 * Math.sin(t - 0.7)
    return [x, 1.328 + rise * envelope * Math.max(0, Math.cos(a)) ** 0.86, z]
  }
  const mouseRows = 32,
    mouseCols = 24
  const mouseMesh = Array.from({ length: mouseRows + 1 }, (_, i) =>
    Array.from({ length: mouseCols + 1 }, (_, j) => {
      const t = (Math.PI * i) / mouseRows,
        a = Math.PI * (j / mouseCols - 0.5)
      const across = sub(mouseSurface(t, a + 0.001), mouseSurface(t, a - 0.001))
      const along = sub(
        mouseSurface(Math.min(Math.PI, t + 0.001), a),
        mouseSurface(Math.max(0, t - 0.001), a),
      )
      return {
        point: mouseSurface(t, a),
        normal: i === 0 ? [0, 0, -1] : i === mouseRows ? [0, 0, 1] : unit(cross(along, across)),
      }
    }),
  )
  for (let i = 0; i < mouseRows; i++) {
    for (let j = 0; j < mouseCols; j++) {
      const a = mouseMesh[i][j],
        b = mouseMesh[i + 1][j],
        c = mouseMesh[i + 1][j + 1],
        d = mouseMesh[i][j + 1]
      for (const face of [
        [a, b, c],
        [a, c, d],
      ])
        tri(
          face.map((v) => v.point),
          '#ecebe2',
          face.map((v) => v.normal),
        )
    }
    for (const j of [0, mouseCols]) {
      const edge = [mouseMesh[i][j].point, mouseMesh[i + 1][j].point]
      if (j === 0) edge.reverse()
      let previous = edge
      for (const [y, scale, color] of [
        [1.324, 0.995, '#e1e1d8'],
        [1.321, 0.982, '#818682'],
        [1.312, 0.958, '#babdb9'],
        [1.306, 0.9, '#a0a5a1'],
      ]) {
        const ring = edge.map(([x, , z]) => [
          mouseX + (x - mouseX) * scale,
          y,
          mouseZ + (z - mouseZ) * scale,
        ])
        quad(previous[0], previous[1], ring[1], ring[0], color)
        previous = ring
      }
    }
  }
  // The button split follows the crown and meets the recessed wheel surround.
  for (let i = 1; i < 14; i++) {
    const center = mouseCols / 2
    tube(mouseMesh[i][center].point, mouseMesh[i + 1][center].point, 0.0016, 0.0016, '#95978f')
  }
  const [wheelX, wheelY, wheelZ] = mouseSurface(1.06, 0)
  oval(wheelX, wheelY, wheelZ, 0.024, 0.003, 0.041, '#686e68', 0, -0.23)
  const axleY = wheelY - 0.024,
    radius = 0.038
  tube([wheelX - 0.016, axleY, wheelZ], [wheelX + 0.016, axleY, wheelZ], radius, radius, '#424843')
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.29
    const y = axleY + radius * Math.cos(angle),
      z = wheelZ + radius * Math.sin(angle)
    tube([wheelX - 0.014, y, z], [wheelX + 0.014, y, z], 0.0016, 0.0016, '#7c8179')
  }
  part('cup')
  const [cupX, liquidY, cupZ] = drinkSurface
  const cupProfile = [
    [0.112, 1.3],
    [0.13, 1.315],
    [0.145, 1.561],
    [0.143, 1.57],
    [0.136, 1.573],
    [0.13, 1.568],
    [0.128, liquidY],
  ]
  for (let i = 0; i < 48; i++) {
    const ringPoint = (r, y, k) => [
      cupX + r * Math.cos((k * TAU) / 48),
      y,
      cupZ + r * Math.sin((k * TAU) / 48),
    ]
    for (let j = 1; j < cupProfile.length; j++) {
      const [r0, y0] = cupProfile[j - 1],
        [r1, y1] = cupProfile[j]
      quad(
        ringPoint(r0, y0, i),
        ringPoint(r1, y1, i),
        ringPoint(r1, y1, i + 1),
        ringPoint(r0, y0, i + 1),
        j < 3 ? '#e0ba83' : '#f1d6ac',
      )
    }
    // A narrow meniscus rises against the inner glaze.
    quad(
      ringPoint(0.128, liquidY + 0.002, i),
      ringPoint(0.122, liquidY, i),
      ringPoint(0.122, liquidY, i + 1),
      ringPoint(0.128, liquidY + 0.002, i + 1),
      '#aa7954',
    )
    tri(
      [[cupX, liquidY, cupZ], ringPoint(0.122, liquidY, i + 1), ringPoint(0.122, liquidY, i)],
      '#734631',
    )
  }
  oval(cupX - 0.045, liquidY + 0.001, cupZ - 0.032, 0.035, 0.0008, 0.007, '#be8962')
  const handleAngle = Math.PI / 6
  // Sweep a single glazed surface around the handle, with flared joins.
  const outward = [Math.cos(handleAngle), 0, Math.sin(handleAngle)]
  const side = [-outward[2], 0, outward[0]]
  let previousRing
  for (let i = 0; i <= 28; i++) {
    const angle = (i * Math.PI) / 28
    const offset = 0.12 + 0.13 * Math.sin(angle)
    const center = [cupX + offset * outward[0], 1.44 + 0.09 * Math.cos(angle), cupZ + offset * outward[2]]
    const axis = unit([0.09 * Math.sin(angle) * outward[0], 0.13 * Math.cos(angle), 0.09 * Math.sin(angle) * outward[2]])
    const radius = 0.024 + 0.012 * Math.cos(angle) ** 8
    const ring = Array.from({ length: 16 }, (_, j) => {
      const a = j * TAU / 16
      const n = axis.map((value, k) => value * Math.cos(a) + side[k] * Math.sin(a))
      return { p: center.map((v, k) => v + radius * n[k]), n }
    })
    if (previousRing) {
      for (let j = 0; j < ring.length; j++) {
        const k = (j + 1) % ring.length
        const a = previousRing[j], b = previousRing[k], c = ring[k], d = ring[j]
        tri([a.p, b.p, c.p], '#e0ba83', [a.n, b.n, c.n])
        tri([a.p, c.p, d.p], '#e0ba83', [a.n, c.n, d.n])
      }
    }
    previousRing = ring
  }
  part('lamp')
  buildTaskLamp({ tri, tube, part })

  buildFloorObjects({ part, tri })
  part('cat')
  buildSleepingCat({ part, tri, oval, tube })
  buildChair({ part, tri, tube, shell })
  part('developer')
  buildDeveloper({ tri, oval, tube, shell, part })
  parts[parts.length - 1].end = vertices.length
  return new Float32Array(vertices)
}
