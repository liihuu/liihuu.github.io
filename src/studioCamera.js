export const HOME = { yaw: 0.48, pitch: 0.32 }
export const centre = [-0.14, 1.85, -0.46]
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export function smoothstep(lo, hi, value) {
  const t = clamp((value - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}

export function projectPoint(view, x, y, z) {
  const { matrix, unit, width, height } = view
  const dx = x - centre[0],
    dy = y - centre[1],
    dz = z - centre[2]
  return [
    width / 2 + unit * (matrix[0] * dx + matrix[6] * dz),
    height / 2 - unit * (matrix[1] * dx + matrix[4] * dy + matrix[7] * dz),
  ]
}
