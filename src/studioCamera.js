export const HOME = { yaw: 0.48, pitch: 0.32 }
const roomCentre = [-0.14, 1.85, -0.46]
export const developerHead = [-0.651, 1.85, 0.44]
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export function smoothstep(lo, hi, value) {
  const t = clamp((value - lo) / (hi - lo), 0, 1)
  return t * t * (3 - 2 * t)
}

export function studioView(width, height, yaw, pitch, entryProgress) {
  const portrait = 1 - smoothstep(0.5, 1.1, width / height)
  const span = 6.96 - 0.4 * portrait
  const wide = Math.max(Math.min(width / span, height / 5.63), width / 20, height / 20)
  // Match the illustrated headphones, then track across the desk as the camera backs out.
  const near = Math.max(2.25 * wide, Math.min(width / 1.55, height / 1.55, 315))
  const closeUp = 1 - smoothstep(0.13, 0.96, entryProgress)
  const focus = 1 - smoothstep(0.18, 0.85, entryProgress)
  const centre = roomCentre.map((value, i) => value + (developerHead[i] - value) * focus)
  centre[1] -= Math.min(0.23, 55 / near) * focus
  const azimuth = yaw + 0.075 * portrait - 0.39 * closeUp
  const elevation = pitch + 0.225 * portrait - (0.17 + 0.13 * portrait) * closeUp
  const a = Math.cos(azimuth),
    b = Math.sin(azimuth),
    c = Math.cos(elevation),
    d = Math.sin(elevation)
  const matrix = [a, -b * d, b * c, 0, c, d, -b, -a * d, a * c]
  const unit = wide * (near / wide) ** closeUp
  return { matrix, centre, unit, width, height, sx: 2 * unit / width, sy: 2 * unit / height }
}

export function projectPoint(view, x, y, z) {
  const { matrix, centre, unit, width, height } = view
  const dx = x - centre[0],
    dy = y - centre[1],
    dz = z - centre[2]
  return [
    width / 2 + unit * (matrix[0] * dx + matrix[6] * dz),
    height / 2 - unit * (matrix[1] * dx + matrix[4] * dy + matrix[7] * dz),
  ]
}
