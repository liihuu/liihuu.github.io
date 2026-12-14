import { Matrix4, Vector3 } from 'three'
import { lampAxis, lampLight } from './taskLamp'

// Aim the orthographic shadow camera at the window opening. Only rays that
// pass through the reveal and the moving sash can reach the room.
export const sunDirection = [-1, 0.45, 0.26]
function lightView(origin, axis) {
  const eye = new Vector3(...origin)
  const target = eye.clone().add(new Vector3(...axis))
  return new Matrix4().lookAt(eye, target, new Vector3(0, 1, 0)).setPosition(eye).invert()
}
const opening = [-3, 2.12, -0.08]
const sunEye = opening.map((x, i) => x + 3 * sunDirection[i])
const sunlight = new Matrix4()
  .makeOrthographic(-1.8, 1.8, 1.65, -1.65, 0.1, 12)
  .multiply(lightView(sunEye, sunDirection.map((v) => -v)))
const taskLight = new Matrix4()
  .makePerspective(-0.12, 0.12, 0.12, -0.12, 0.08, 4)
  .multiply(lightView(lampLight, lampAxis))

const depthVertex = `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 projection;
  uniform bool throughGlass;
  void main() {
    bool sky = uv.x > .52 && uv.y >= 0. && uv.y < .32;
    gl_Position = throughGlass && sky ? vec4(2.,2.,2.,1.) : projection*vec4(position,1.);
  }`
const depthFragment = `
  precision highp float;
  void main() {
    // Two colour channels keep this pass available on WebGL 1 without depth textures.
    float z = gl_FragCoord.z * 255.;
    gl_FragColor = vec4(floor(z)/255., fract(z), 0., 1.);
  }`

export function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  // The lighting and depth programs share the same interleaved vertex buffer.
  gl.bindAttribLocation(program, 0, 'position')
  gl.bindAttribLocation(program, 1, 'uv')
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  console.warn(gl.getProgramInfoLog(program))
  gl.deleteProgram(program)
  return null
}

export function createDepthPass(gl, scene, vertexCount) {
  const program = createProgram(gl, depthVertex, depthFragment)
  if (!program) return null
  const projection = gl.getUniformLocation(program, 'projection')
  const throughGlass = gl.getUniformLocation(program, 'throughGlass')
  const frame = gl.createFramebuffer()
  const depth = gl.createRenderbuffer()
  const limit = Math.min(
    gl.canvas.clientWidth <= 680 ? 1024 : 1536,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    gl.getParameter(gl.MAX_TEXTURE_SIZE),
  )
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, limit, limit)
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
  function map(name, unit, transform) {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, limit, limit, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(gl.getUniformLocation(scene, name), unit)
    if (transform)
      gl.uniformMatrix4fv(gl.getUniformLocation(scene, name + 'Matrix'), false, transform.elements)
    return texture
  }
  const sun = map('sunMap', 3, sunlight)
  const lamp = map('lampMap', 4, taskLight)
  const view = map('viewMap', 5)
  function dispose() {
    for (const texture of [sun, lamp, view]) gl.deleteTexture(texture)
    gl.deleteRenderbuffer(depth)
    gl.deleteFramebuffer(frame)
    gl.deleteProgram(program)
  }
  const complete = [sun, lamp, view].every((texture) => {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
  })
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.bindRenderbuffer(gl.RENDERBUFFER, null)
  gl.activeTexture(gl.TEXTURE0)
  if (!complete) {
    dispose()
    return null
  }
  const camera = new Matrix4()
  const offset = new Matrix4()
  let geometryDirty = true, lampDirty = true

  function render(texture, matrix) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1i(throughGlass, texture === sun)
    gl.uniformMatrix4fv(projection, false, matrix.elements)
    gl.drawArrays(gl.TRIANGLES, 0, vertexCount)
  }
  return {
    invalidate() {
      geometryDirty = lampDirty = true
    },
    draw(m, centre, sx, sy, lampPower) {
      const moved = camera.elements[0] !== m[0]*sx || camera.elements[5] !== m[4]*sy ||
        camera.elements[8] !== m[6]*sx || centre.some((value, i) => offset.elements[12 + i] !== -value)
      if (!geometryDirty && !moved && !(lampPower && lampDirty)) return
      gl.useProgram(program)
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.clearColor(1, 1, 1, 1)
      gl.viewport(0, 0, limit, limit)
      if (geometryDirty) render(sun, sunlight)
      if (lampPower && lampDirty) {
        render(lamp, taskLight)
        lampDirty = false
      }
      if (geometryDirty || moved) {
        offset.makeTranslation(-centre[0], -centre[1], -centre[2])
        camera.set(
          m[0]*sx, m[3]*sx, m[6]*sx, 0,
          m[1]*sy, m[4]*sy, m[7]*sy, 0,
          -m[2]/12, -m[5]/12, -m[8]/12, 0,
          0, 0, 0, 1,
        ).multiply(offset)
        render(view, camera)
        geometryDirty = false
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.clearColor(0, 0, 0, 0)
      gl.useProgram(scene)
    },
    dispose,
  }
}
