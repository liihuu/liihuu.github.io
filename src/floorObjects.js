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

// Equirectangular atlas patch shared by both renderers.
const patch = { x: 1480, y: 1780, w: 480, h: 240 }
export function paintBasketball(g) {
  const { x, y, w, h } = patch
  const image = g.createImageData(w, h)
  for (let row = 0; row < h; row++) {
    const lat = ((row + 0.5) / h - 0.5) * Math.PI
    for (let col = 0; col < w; col++) {
      const lon = ((col + 0.5) / w) * Math.PI * 2
      const nx = Math.cos(lat) * Math.cos(lon),
        ny = Math.sin(lat),
        nz = Math.cos(lat) * Math.sin(lon)
      const cross = Math.asin(Math.min(Math.abs(nx), Math.abs(ny)))
      // Convert the curved channel's implicit value to angular distance
      // using the gradient projected onto the sphere's tangent plane.
      const slopeZ = 0.64 * nz
      const radial = Math.abs(nx) + slopeZ * nz
      const tangentSlope = Math.sqrt(Math.max(0.0001, 1 + slopeZ * slopeZ - radial * radial))
      const arc = Math.abs(Math.abs(nx) - 0.72 + 0.32 * nz * nz) / tangentSlope
      const seam = Math.min(cross, arc)
      const leather = Math.max(0, Math.min(1, (seam - 0.026) / 0.017))
      const lip = 7 * Math.exp(-((seam - 0.055) ** 2) / 0.00012)
      const grain =
        5 * Math.cos(col * Math.PI * 0.75) * Math.sin(row * Math.PI * 0.8 + col * 0.4) + lip
      const i = (row * w + col) * 4
      image.data[i] = 38 + leather * (197 + grain)
      image.data[i + 1] = 31 + leather * (91 + grain)
      image.data[i + 2] = 26 + leather * (28 + grain)
      image.data[i + 3] = 255
    }
  }
  g.putImageData(image, x, y)
}

export function buildFloorObjects({ part, tri }) {
  const { ball } = floorObjects
  part('ball')
  function vertex(i, j) {
    const lon = (i * Math.PI) / 16,
      lat = (j / 16 - 0.5) * Math.PI
    const x = Math.cos(lat) * Math.cos(lon),
      y = Math.sin(lat),
      z = Math.cos(lat) * Math.sin(lon)
    // Cant the panels across the face and turn the ball toward the open room.
    const roll = 0.32,
      yaw = 0.34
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
        (patch.x + 1 + (i / 32) * (patch.w - 2)) / 2048,
        (patch.y + 1 + (j / 16) * (patch.h - 2)) / 2048,
      ],
    ]
  }
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 16; j++) {
      const a = vertex(i, j),
        b = vertex(i + 1, j),
        c = vertex(i + 1, j + 1),
        d = vertex(i, j + 1)
      for (const face of [
        [a, c, b],
        [a, d, c],
      ])
        tri(
          face.map((v) => v[0]),
          '#ffffff',
          face.map((v) => v[1]),
          face.map((v) => v[2]),
        )
    }
}

export function createFloorMotion(mesh, parts, upload) {
  const origin = floorObjects.ball
  const ball = { ...origin }
  const { start, end } = parts.find((part) => part.kind === 'ball')
  const base = mesh.slice(start, end)
  let vx = 0,
    vz = 0,
    spin = 0
  function place(angle) {
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    for (let i = 0; i < base.length; i += 12) {
      const k = start + i
      const x = base[i] - origin.x,
        y = base[i + 1] - origin.y
      mesh[k] = ball.x + x * cos - y * sin
      mesh[k + 1] = ball.y + x * sin + y * cos
      mesh[k + 2] = base[i + 2] + ball.z - origin.z
      mesh[k + 3] = base[i + 3] * cos - base[i + 4] * sin
      mesh[k + 4] = base[i + 3] * sin + base[i + 4] * cos
    }
    upload(start, mesh.subarray(start, start + base.length))
  }
  function activate(reduced) {
    vx = ball.x > -1.3 ? -1.35 : 1.35
    vz = ball.z > 1.75 ? -0.46 : 0.46
    if (reduced) {
      step(0.32)
      vx = vz = 0
    }
  }
  function step(dt) {
    if (Math.abs(vx) + Math.abs(vz) <= 0.025) return false
    const oldX = ball.x
    ball.x += vx * dt
    ball.z += vz * dt
    if (ball.x < -2.62 || ball.x > 1.85) {
      vx *= -0.65
      ball.x = Math.max(-2.62, Math.min(1.85, ball.x))
    }
    if (ball.z < 1.45 || ball.z > 2.13) {
      vz *= -0.65
      ball.z = Math.max(1.45, Math.min(2.13, ball.z))
    }
    const rugInset = Math.min(
      rug.width / 2 - Math.abs(ball.x - rug.x),
      rug.depth / 2 - Math.abs(ball.z - rug.z),
    )
    ball.y = origin.y + rug.thickness * smoothstep(-0.08, 0, rugInset)
    spin -= (ball.x - oldX + vz * dt * 0.6) / ballRadius
    const friction = Math.exp(-2.25 * dt)
    vx *= friction
    vz *= friction
    place(spin)
    return true
  }
  return { poses: { ball }, activate, step }
}
