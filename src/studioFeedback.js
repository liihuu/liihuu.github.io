import { keyTravel } from './keyboardLayout'
import { shelfTop } from './studioObjects'
// Pick the foremost triangle under the pointer, including geometry that can
// hide an interactive part. The orthographic test uses the renderer's basis.
export function pickPart(vertices, parts, view, x, y) {
  const { matrix: m, centre, unit, width, height } = view
  const px = (x - width / 2) / unit,
    py = (height / 2 - y) / unit
  let nearest = -Infinity,
    hit = -1
  const u = [],
    v = [],
    depth = []
  for (let i = 0; i < vertices.length; i += 36) {
    for (let j = 0; j < 3; j++) {
      const k = i + j * 12
      const dx = vertices[k] - centre[0],
        dz = vertices[k + 2] - centre[2]
      const dy = vertices[k + 1] - centre[1]
      u[j] = m[0] * dx + m[6] * dz - px
      v[j] = m[1] * dx + m[4] * dy + m[7] * dz - py
      depth[j] = m[2] * dx + m[5] * dy + m[8] * dz
    }
    if (Math.min(...u) > 0 || Math.max(...u) < 0 || Math.min(...v) > 0 || Math.max(...v) < 0)
      continue
    const a = u[1] * v[2] - u[2] * v[1],
      b = u[2] * v[0] - u[0] * v[2],
      c = u[0] * v[1] - u[1] * v[0]
    if (Math.min(a, b, c) < 0 && Math.max(a, b, c) > 0) continue
    const z = (a * depth[0] + b * depth[1] + c * depth[2]) / (a + b + c)
    if (z > nearest) {
      nearest = z
      hit = i
    }
  }
  return parts.find((p) => p.start <= hit && hit < p.end)
}

// Short material resonances, excited only by an intentional click.
const notes = {
  window: [1180, 1830, 0.22],
  cup: [1440, 2165, 0.32],
  pot: [780, 1280, 0.18],
  desk: [152, 284, 0.075],
  shelf: [192, 320, 0.075],
  book: [138, 207, 0.055],
  drawer: [134, 220, 0.1],
  lampSwitch: [730, 1310, 0.035],
  key: [420, 1280, 0.045],
  keyboard: [260, 640, 0.05],
  mouse: [940, 1750, 0.029],
  chair: [155, 370, 0.085],
  leaves: [370, 530, 0.035],
  clock: [784, 1568, 0.65],
  contact: [330, 640, 0.04],
  monitorSwitch: [520, 980, 0.045],
}
export function playContact(ctx, kind, note) {
  if (!Object.hasOwn(notes, kind)) return
  const pitch = [261.63, 293.66, 329.63, 392, 440][note]
  const [low, high, length] = kind === 'book' && pitch ? [pitch, pitch * 2, 0.48] : notes[kind]
  for (const [frequency, level] of [
    [low, 0.065],
    [high, 0.026],
  ]) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime
    osc.type = ['window', 'cup', 'book', 'clock'].includes(kind) ? 'sine' : 'triangle'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(level, t + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t)
    osc.stop(t + length)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
    }
  }
}

export function movePart(mesh, part, base, value) {
  const angle = value * (part.kind === 'catEar' ? -part.earSide * 0.69 : 0.042),
    cos = Math.cos(angle),
    sin = Math.sin(angle)
  for (let i = 0; i < base.length; i += 12) {
    const k = part.start + i,
      x = base[i],
      y = base[i + 1],
      z = base[i + 2]
    switch (part.kind) {
      case 'catEar': {
        const [cx, cy] = part.pivot
        mesh[k] = cx + (x - cx) * cos - (y - cy) * sin
        mesh[k + 1] = cy + (x - cx) * sin + (y - cy) * cos
        mesh[k + 3] = base[i + 3] * cos - base[i + 4] * sin
        mesh[k + 4] = base[i + 3] * sin + base[i + 4] * cos
        break
      }
      case 'lampSwitch':
        mesh[k + 1] = y - 0.004 * value
        break
      case 'key':
        mesh[k + 1] = y - keyTravel * value
        break
      case 'mouse': {
        const front = Math.max(0, Math.min(1, (-0.42 - z) / 0.22))
        const travel = Math.max(0, Math.min(0.006, (y - 1.306) * 0.27))
        mesh[k + 1] = y - value * front * travel
        break
      }
      case 'windowSash':
        mesh[k + 2] = z + part.travel * value
        break
      case 'drawer':
        mesh[k + 2] = z + 0.91 * value
        break
      case 'book':
        mesh[k + 2] = z + (0.09 * value * Math.max(0, y - shelfTop)) / 0.35
        break
      case 'leaves':
        mesh[k] = x + 0.22 * value * (z + 1.98)
        mesh[k + 2] = z - 0.09 * value * (x - 2.17)
        break
      case 'cup':
        mesh[k + 1] = y + value
        break
      case 'chair':
        mesh[k] = -0.68 + (x + 0.68) * cos + (z - 0.77) * sin
        mesh[k + 2] = 0.77 - (x + 0.68) * sin + (z - 0.77) * cos
        mesh[k + 3] = base[i + 3] * cos + base[i + 5] * sin
        mesh[k + 5] = -base[i + 3] * sin + base[i + 5] * cos
        break
      case 'developerArms': {
        const side = x < -0.68 ? -1 : 1
        const pivotX = -0.68 + side * 0.284,
          pivotY = 1.457,
          pivotZ = 0.623
        const armAngle = value * 1.02,
          armCos = Math.cos(armAngle),
          armSin = Math.sin(armAngle)
        const dy = y - pivotY,
          dz = z - pivotZ
        mesh[k] = x
        mesh[k + 1] = pivotY + dy * armCos - dz * armSin
        mesh[k + 2] = pivotZ + dy * armSin + dz * armCos
        const ny = base[i + 4],
          nz = base[i + 5]
        mesh[k + 3] = base[i + 3]
        mesh[k + 4] = ny * armCos - nz * armSin
        mesh[k + 5] = ny * armSin + nz * armCos
        break
      }
    }
  }
}
