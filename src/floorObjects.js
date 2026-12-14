import { smoothstep } from './studioCamera'
import { rug } from './studioFabrics'

const ballRadius = 0.195
export const floorObjects = {
  ball: {
    label: '轻推地上的篮球',
    x: -1.79,
    y: 0.03 + ballRadius,
    z: 1.48,
    width: 2 * ballRadius,
    height: 2 * ballRadius,
  },
}

// Leave room around the UV island for the lower mip levels at the silhouette.
const patch = { x: 1480, y: 1780, w: 480, h: 240 }
const gutter = 8
const tau = Math.PI * 2

// A staggered row of leather pebbles gets shorter towards each pole. Every
// row closes on itself so the grain follows the ball through a full turn.
function pebbleRow(count, row, u, v) {
  const column = u * count + (row % 2) * 0.5
  const index = Math.round(column)
  const seed = row * 3271 + ((index + count) % count) * 137
  const jitter = Math.sin(seed * 45.78)
  const dx = column - index + jitter * 0.1
  const dy = (v - row) * 0.86 + 0.08 * Math.cos(seed)
  const r = dx * dx + dy * dy
  const dome = 1 - smoothstep(0.045, 0.255 + 0.025 * jitter, r)
  return dome * (15 + 4 * jitter + 28 * dy - 18 * dx)
}

export function paintBasketball(g) {
  const { x, y, w, h } = patch
  const image = g.createImageData(w, h)
  for (let row = 0; row < h; row++) {
    const lat = ((row - gutter + 0.5) / (h - 2 * gutter) - 0.5) * Math.PI
    const grainY = (lat / Math.PI + 0.5) * 84
    const grainRow = Math.floor(grainY)
    const lower = Math.max(1, Math.round(144 * Math.sin((grainRow / 84) * Math.PI)))
    const upper = Math.max(1, Math.round(144 * Math.sin(((grainRow + 1) / 84) * Math.PI)))
    const ny = Math.sin(lat)
    for (let col = 0; col < w; col++) {
      const u = (col - gutter + 0.5) / (w - 2 * gutter)
      const lon = u * tau
      const nx = Math.cos(lat) * Math.cos(lon),
        nz = Math.cos(lat) * Math.sin(lon)
      // Two great circles and two bowed seams divide the leather into
      // eight panels. Measure width along the sphere, even near the returns.
      const slopeZ = 0.8 * nz
      const radial = Math.abs(nx) + slopeZ * nz
      const tangentSlope = Math.sqrt(Math.max(0.0001, 1 + slopeZ * slopeZ - radial * radial))
      const panel = Math.abs(nx) - 0.73 + 0.4 * nz * nz
      const seam = Math.min(Math.abs(nx), Math.abs(ny), Math.abs(panel) / tangentSlope)
      const leather = smoothstep(0.023, 0.038, seam)
      // The channel sits below a compressed, slightly polished leather lip.
      const bevel = 14 * Math.exp(-(((seam - 0.062) / 0.014) ** 2))
      const recess = 48 * (1 - smoothstep(0.028, 0.059, seam))
      const pebbles =
        pebbleRow(lower, grainRow, u, grainY) + pebbleRow(upper, grainRow + 1, u, grainY)
      const wear = 3 * Math.sin(nx * 23 + ny * 13) * Math.sin(18 * nz - ny * 9)
      const dye = (panel > 0 ? -6 : 4) + 4 * Math.sign(nx * ny)
      const shade = dye + wear + (pebbles - 8) * smoothstep(0.05, 0.09, seam) + bevel - recess
      const rubber = 6 * smoothstep(0.006, 0.025, seam)
      const i = (row * w + col) * 4
      image.data[i] = 33 + rubber + leather * (191 + shade)
      image.data[i + 1] = 27 + rubber + leather * (70 + shade * 0.86)
      image.data[i + 2] = 25 + rubber + leather * (13 + shade * 0.52)
      image.data[i + 3] = 255
    }
  }
  g.putImageData(image, x, y)
}

export function buildFloorObjects({ part, tri }) {
  const { ball } = floorObjects
  part('ball')
  const steps = 24
  function vertex(i, j) {
    const lon = (i * Math.PI) / steps,
      lat = (j / steps - 0.5) * Math.PI
    const x = Math.cos(lat) * Math.cos(lon),
      y = Math.sin(lat),
      z = Math.cos(lat) * Math.sin(lon)
    // Cant the panels across the face and turn the ball toward the open room.
    const roll = 0.48,
      yaw = 0.26
    const across = x * Math.cos(roll) - y * Math.sin(roll)
    const n = [
      across * Math.cos(yaw) + z * Math.sin(yaw),
      x * Math.sin(roll) + y * Math.cos(roll),
      z * Math.cos(yaw) - across * Math.sin(yaw),
    ]
    return [
      [ball.x + ballRadius * n[0], ball.y + ballRadius * n[1], ball.z + ballRadius * n[2]],
      n,
      [
        (patch.x + gutter + (i / (2 * steps)) * (patch.w - 2 * gutter)) / 2048,
        (patch.y + gutter + (j / steps) * (patch.h - 2 * gutter)) / 2048,
      ],
    ]
  }
  function triangle(...face) {
    tri(
      face.map((v) => v[0]),
      '#ffffff',
      face.map((v) => v[1]),
      face.map((v) => v[2]),
    )
  }
  let previous
  for (let j = 0; j <= steps; j++) {
    const row = Array.from({ length: 2 * steps + 1 }, (_, i) => vertex(i, j))
    if (previous) {
      for (let i = 0; i < 2 * steps; i++) {
        if (j > 1) triangle(previous[i], row[i + 1], previous[i + 1])
        if (j < steps) triangle(previous[i], row[i], row[i + 1])
      }
    }
    previous = row
  }
}

export function createFloorMotion(mesh, parts, upload) {
  const origin = floorObjects.ball
  const ball = { ...origin }
  const { start, end } = parts.find((part) => part.kind === 'ball')
  const base = mesh.slice(start, end)
  const axes = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  let vx = 0,
    vz = 0

  // Rotate the ball's local axes around the horizontal perpendicular to the
  // actual path. This keeps the point touching the ground stationary.
  function rotate(dx, dz) {
    const distance = Math.hypot(dx, dz)
    if (!distance) return
    const ux = dx / distance,
      uz = dz / distance
    const cos = Math.cos(distance / ballRadius),
      sin = Math.sin(distance / ballRadius)
    for (let i = 0; i < 9; i += 3) {
      const along = axes[i] * ux + axes[i + 2] * uz
      const horizontal = along * (cos - 1) + axes[i + 1] * sin
      axes[i] += horizontal * ux
      axes[i + 1] = axes[i + 1] * cos - along * sin
      axes[i + 2] += horizontal * uz
    }
  }
  function place() {
    for (let i = 0; i < base.length; i += 12) {
      const k = start + i
      const x = base[i + 3],
        y = base[i + 4],
        z = base[i + 5]
      mesh[k + 3] = axes[0] * x + axes[3] * y + axes[6] * z
      mesh[k + 4] = axes[1] * x + axes[4] * y + axes[7] * z
      mesh[k + 5] = axes[2] * x + axes[5] * y + axes[8] * z
      mesh[k] = ball.x + ballRadius * mesh[k + 3]
      mesh[k + 1] = ball.y + ballRadius * mesh[k + 4]
      mesh[k + 2] = ball.z + ballRadius * mesh[k + 5]
    }
    upload(start, mesh.subarray(start, end))
  }
  function activate(reduced) {
    vx = ball.x > -1.3 ? -1.35 : 1.35
    vz = ball.z > 1.75 ? -0.46 : 0.46
    if (reduced) {
      step(0.32)
      vx = vz = 0
    }
  }
  function advance(dt) {
    const speed = Math.hypot(vx, vz)
    const oldX = ball.x,
      oldZ = ball.z
    // Rolling resistance brings the ball to rest in finite time.
    const carpet = (ball.y - origin.y) / rug.thickness
    const drag = 1.1 + 0.64 * carpet
    const resistance = 0.38 + 0.2 * carpet
    const next = Math.max(0, speed - (resistance + speed * drag) * dt)
    const travel = 0.5 * (speed + next) * dt
    ball.x += (vx / speed) * travel
    ball.z += (vz / speed) * travel
    const ratio = next / speed
    vx *= ratio
    vz *= ratio
    if (ball.x < -2.62 || ball.x > 1.85) {
      vx *= -0.65
      ball.x = Math.max(-2.62, Math.min(1.85, ball.x))
    }
    if (ball.z < 1.45 || ball.z > 2.13) {
      vz *= -0.65
      ball.z = Math.max(1.45, Math.min(2.13, ball.z))
    }
    // Follow the rounded binding as soon as the sphere touches its upper edge.
    const corner = 0.149
    const edgeX = Math.abs(ball.x - rug.x) - rug.width / 2 + 0.155
    const edgeZ = Math.abs(ball.z - rug.z) - rug.depth / 2 + 0.155
    const gap = Math.max(0, Math.hypot(Math.max(0, edgeX), Math.max(0, edgeZ)) - corner)
    const height = Math.sqrt(Math.max(0, ballRadius ** 2 - gap ** 2))
    ball.y = origin.y + Math.max(0, height + rug.thickness - ballRadius)
    rotate(ball.x - oldX, ball.z - oldZ)
  }
  function step(dt) {
    if (!vx && !vz) return false
    // Sample the transition to the rug even on slow frames. Upload only once.
    const steps = Math.max(1, Math.ceil(dt * 120))
    for (let i = 0; i < steps && (vx || vz); i++) advance(dt / steps)
    place()
    return true
  }
  return { poses: { ball }, activate, step }
}
