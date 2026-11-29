import { diffuserRadius, lampAxis, lampLight } from './taskLamp'
import { objects } from './studioObjects'
import { createWindowSky } from './windowView'
import { HOME, centre, clamp, smoothstep } from './studioCamera'

const vertexSource = `
  attribute vec3 position, normal, color;
  attribute vec2 uv;
  uniform mediump mat3 camera;
  uniform vec2 scale;
  varying vec3 world;
  varying vec3 tint;
  varying vec3 surfaceNormal;
  varying vec2 texcoord;
  void main() {
    vec3 p = position;
    world = p;
    vec3 v = camera * (p-vec3(${centre.join(',')}));
    gl_Position = vec4(v.xy*scale, -v.z/96., 1.);
    float light = .76 + .28*max(dot(normal,normalize(vec3(-.56,.83,.68))),0.);
    surfaceNormal=normal;
    tint = color*(uv.y < -1.5 ? mix(.88,light,.18) : light);
    texcoord = uv;
  }`
const fragmentSource = `
  precision mediump float;
  uniform sampler2D atlas;
  uniform sampler2D sky;
  uniform sampler2D editor;
  uniform mediump mat3 camera;
  uniform float night;
  uniform vec2 ballCenter;
  uniform float lampPower;
  uniform float screenPower;
  varying vec3 world;
  varying vec3 tint;
  varying vec3 surfaceNormal;
  varying vec2 texcoord;
  void main() {
    bool outside = texcoord.x > .52 && texcoord.y >= 0. && texcoord.y < .32;
    bool screen = texcoord.x >= 0. && texcoord.x < .51 && texcoord.y < .22;
    vec3 base = texcoord.x < 0. ? tint : texture2D(atlas,texcoord).rgb;
    if(texcoord.x>.71 && texcoord.y>.86)base*=.67+.40*max(dot(surfaceNormal,normalize(vec3(-.56,.83,.68))),0.);
    if(outside) {
      vec2 uv=(texcoord*2048.-vec2(1080.,0.))/vec2(940.,640.);
      gl_FragColor=texture2D(sky,uv);
      return;
    }
    if(screen) {
      base=texture2D(editor,texcoord*vec2(2.,4.)).rgb;
      // A matte panel catches a broad wash from the window even in standby.
      float u=texcoord.x*2., v=texcoord.y*(2048./440.);
      float wash=clamp(.68-u+.24*(1.-v)+.35*camera[0].z,0.,1.);
      float glass=.016+(.014+.059*(1.-night))*wash*wash;
      vec3 emission=base*(.95-.10*(1.-camera[2].z)) * screenPower;
      gl_FragColor=vec4(emission+glass*vec3(.83,.92,1.),1.);
      return;
    }
    vec3 windowOffset=(world-vec3(-2.84,2.12,-.08))*vec3(.40,.59,.58);
    float indirect=1./(1.+dot(windowOffset,windowOffset));
    vec3 n=surfaceNormal/max(length(surfaceNormal),.001);
    vec3 daylight=base*(vec3(.74,.78,.82)+indirect*vec3(.22,.24,.21));
    float wall = 1.-smoothstep(.05,.25,abs(world.z+2.21));
    vec2 shadow=(world.xy-vec2(.14,1.92))/vec2(1.65,.82);
    daylight *= 1.-.24*wall*exp(-dot(shadow,shadow));

    // Warm task light falls onto the desk; the monitor casts a wide, cool fill.
    vec3 lamp = world-vec3(${lampLight.join(',')});
    vec3 direction=vec3(${lampAxis.join(',')});
    float axial=dot(lamp,direction);
    vec3 radial=lamp-axial*direction;
    float spread=.19+.78*max(axial,0.);
    float beam=exp(-dot(radial,radial)/(spread*spread))*
      smoothstep(-.13,.0,axial)/(1.+.48*axial*axial);
    float bounce=1./(1.+2.7*dot(lamp,lamp));
    vec3 monitor=(world-vec3(${objects.project.x},${objects.project.y},${
      objects.project.z
    }))*vec3(.69,.94,.72);
    float glow=smoothstep(-.025,.35,world.z - ${objects.project.z})/(1.+1.4*dot(monitor,monitor));
    vec3 moon=(world-vec3(-2.84,2.12,-.08))*vec3(.64,.66,.54);
    float moonlight=.65/(1.+dot(moon,moon));
    vec3 lamplight=base*(vec3(.19,.25,.38)+moonlight*vec3(.19,.29,.48)+
      lampPower*(beam+.60*bounce)*vec3(1.03,.84,.58)+glow*vec3(.32,.43,.50)*screenPower);
    if(texcoord.y < -1.5) {
      vec3 fill=vec3(.23,.27,.34)+moonlight*vec3(.23,.30,.39)+
        lampPower*bounce*vec3(.69,.42,.21)+screenPower*glow*vec3(.12,.16,.20);
      lamplight=base*fill*(1.-.24*wall*exp(-dot(shadow,shadow)));
    }
    bool bulb=length(radial)<${diffuserRadius} && abs(axial)<.002;
    if(bulb) lamplight=mix(base*.42,vec3(1.,.91,.63),lampPower);
    if(bulb) daylight=mix(base*.65,vec3(1.,.94,.76),lampPower);
    vec3 shaded=mix(daylight,lamplight,night);
    // A broad window reflection gives rounded, dark hardware a satin finish.
    vec3 halfVector=normalize(vec3(-.65,.78,.48)+vec3(.42,.30,.86));
    float gloss=pow(max(dot(n,halfVector),0.),22.);
    float hardware=(1.-smoothstep(.20,.43,max(base.r,max(base.g,base.b))))*
      smoothstep(1.28,1.41,world.y);
    // Hair scatters the window light more broadly than the headphone shells.
    if(texcoord.x < -1.5) {
      shaded+=vec3(.040,.032,.028)*pow(max(dot(n,halfVector),0.),4.)*mix(1.,.4,night);
    } else {
      shaded+=vec3(.14,.16,.16)*gloss*hardware*mix(1.,.42,night);
    }
    if (world.y < .031) {
      vec2 desk = (world.xz - vec2(.12,-.98)) / vec2(2.3,.88);
      vec2 chair = (world.xz - vec2(-.68,.77)) / vec2(.59,.52);
      vec2 ball=(world.xz-ballCenter)/vec2(.19,.17);
      shaded *= 1.-.38*exp(-dot(ball,ball)*1.7);
      shaded *= 1. - .23*exp(-dot(desk,desk)) - .30*exp(-dot(chair,chair));
    }
    gl_FragColor=vec4(shaded,1.);
  }`

export function gpuRenderer(canvas, vertices, atlas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  for (const [name, size, offset] of [
    ['position', 3, 0],
    ['normal', 3, 3],
    ['color', 3, 6],
    ['uv', 2, 9],
  ]) {
    const i = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 48, offset * 4)
  }
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const windowSky = createWindowSky()
  const skyTexture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, skyTexture)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    windowSky.canvas.width,
    windowSky.canvas.height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program, 'sky'), 1)
  const editorTexture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, editorTexture)
  const screenScale =
    canvas.clientWidth * devicePixelRatio > 2300 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 2048
      ? 2
      : 1
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1024 * screenScale,
    512 * screenScale,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
  if (anisotropy)
    gl.texParameterf(
      gl.TEXTURE_2D,
      anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(4, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
    )
  gl.uniform1i(gl.getUniformLocation(program, 'editor'), 2)
  gl.activeTexture(gl.TEXTURE1)
  gl.enable(gl.DEPTH_TEST)
  const uniforms = Object.fromEntries(
    ['camera', 'scale', 'night', 'lampPower', 'screenPower', 'ballCenter'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  )
  return {
    screenScale,
    update(start, data) {
      gl.bufferSubData(gl.ARRAY_BUFFER, start * 4, data)
    },
    draw(matrix, sx, sy, night, editor, lampPower, screenPower, floor, seconds) {
      if (editor) {
        gl.activeTexture(gl.TEXTURE2)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, editor)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.activeTexture(gl.TEXTURE1)
      }
      if (windowSky.paint(night, seconds, matrix[6] + Math.sin(HOME.yaw)))
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, windowSky.canvas)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(uniforms.camera, false, matrix)
      gl.uniform2f(uniforms.scale, sx, sy)
      gl.uniform1f(uniforms.night, night)
      gl.uniform1f(uniforms.lampPower, lampPower)
      gl.uniform1f(uniforms.screenPower, screenPower)
      gl.uniform2f(uniforms.ballCenter, floor.ball.x, floor.ball.z)
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 12)
    },
    dispose() {
      gl.deleteBuffer(buffer)
      gl.deleteTexture(texture)
      gl.deleteTexture(skyTexture)
      gl.deleteTexture(editorTexture)
      gl.deleteProgram(program)
    },
  }
}

// A static software rendering of the same mesh keeps the room available on
// devices without WebGL. Its depth buffer also preserves the screen texture.
export function softwareRenderer(canvas, vertices, atlas) {
  const ctx = canvas.getContext('2d')
  const pixels = atlas.getContext('2d').getImageData(0, 0, atlas.width, atlas.height).data
  const sky = createWindowSky()
  let editorPixels, skyPixels
  return function draw(matrix, sx, sy, night, editor, lampPower, screenPower, floor, seconds) {
    if (editor) editorPixels = editor.getContext('2d').getImageData(0, 0, 1024, 440).data
    if (sky.paint(night, seconds, matrix[6] + Math.sin(HOME.yaw)))
      skyPixels = sky.canvas
        .getContext('2d')
        .getImageData(0, 0, sky.canvas.width, sky.canvas.height).data
    const w = canvas.width,
      h = canvas.height
    const image = ctx.createImageData(w, h),
      depth = new Float32Array(w * h).fill(-Infinity)
    function project(i) {
      const x = vertices[i] - centre[0],
        y = vertices[i + 1] - centre[1],
        z = vertices[i + 2] - centre[2]
      return [
        ((1 + sx * (matrix[0] * x + matrix[3] * y + matrix[6] * z)) * w) / 2,
        ((1 - sy * (matrix[1] * x + matrix[4] * y + matrix[7] * z)) * h) / 2,
        matrix[2] * x + matrix[5] * y + matrix[8] * z,
      ]
    }
    for (let i = 0; i < vertices.length; i += 36) {
      const vertexA = project(i),
        vertexB = project(i + 12),
        vertexC = project(i + 24)
      const bx = vertexB[0] - vertexA[0],
        by = vertexB[1] - vertexA[1],
        cx = vertexC[0] - vertexA[0],
        cy = vertexC[1] - vertexA[1],
        det = bx * cy - by * cx
      if (Math.abs(det) < 0.001) continue
      const light =
        0.76 +
        0.28 *
          Math.max(
            0,
            (-0.56 * vertices[i + 3] + 0.83 * vertices[i + 4] + 0.68 * vertices[i + 5]) / 1.21,
          )
      const surfaceLight = vertices[i + 10] < -1.5 ? 0.88 + (light - 0.88) * 0.18 : light
      const fill = [6, 7, 8].map((k) => vertices[i + k] * surfaceLight * 255)
      const minX = Math.max(0, Math.floor(Math.min(vertexA[0], vertexB[0], vertexC[0]))),
        maxX = Math.min(w - 1, Math.ceil(Math.max(vertexA[0], vertexB[0], vertexC[0])))
      const minY = Math.max(0, Math.floor(Math.min(vertexA[1], vertexB[1], vertexC[1]))),
        maxY = Math.min(h - 1, Math.ceil(Math.max(vertexA[1], vertexB[1], vertexC[1])))
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const dx = x + 0.5 - vertexA[0],
            dy = y + 0.5 - vertexA[1],
            u = (dx * cy - dy * cx) / det,
            v = (bx * dy - by * dx) / det,
            t = 1 - u - v
          if (Math.min(u, v, t) < 0) continue
          const k = y * w + x,
            z = t * vertexA[2] + u * vertexB[2] + v * vertexC[2]
          if (z <= depth[k]) continue
          depth[k] = z
          let source = fill,
            offset = 0
          if (vertices[i + 9] >= 0) {
            let tx = Math.floor(
              atlas.width * (t * vertices[i + 9] + u * vertices[i + 21] + v * vertices[i + 33]),
            )
            let ty = Math.floor(
              atlas.height * (t * vertices[i + 10] + u * vertices[i + 22] + v * vertices[i + 34]),
            )
            if (tx >= 1080 && ty < 640) {
              tx = clamp(
                Math.floor(((tx - 1080) / 940) * sky.canvas.width),
                0,
                sky.canvas.width - 1,
              )
              ty = clamp(Math.floor((ty / 640) * sky.canvas.height), 0, sky.canvas.height - 1)
              source = skyPixels
              offset = 4 * (ty * sky.canvas.width + tx)
            } else if (tx < 1024 && ty < 440) {
              source = editorPixels
              offset = 4 * (ty * 1024 + tx)
            } else {
              source = pixels
              offset = 4 * (ty * atlas.width + tx)
            }
          }
          // Reconstruct world position from the orthographic depth, even on broad wall triangles.
          const vx = ((2 * (x + 0.5)) / w - 1) / sx,
            vy = (1 - (2 * (y + 0.5)) / h) / sy
          const wx = centre[0] + matrix[0] * vx + matrix[1] * vy + matrix[2] * z
          const wy = centre[1] + matrix[3] * vx + matrix[4] * vy + matrix[5] * z
          const wz = centre[2] + matrix[6] * vx + matrix[7] * vy + matrix[8] * z
          let r = 1,
            g = 1,
            b = 1
          const litSurface = vertices[i + 9] < 0 || vertices[i + 10] > 0.32
          if (litSurface) {
            const indirect =
              1 /
              (1 + (0.4 * (wx + 2.84)) ** 2 + (0.59 * (wy - 2.12)) ** 2 + (0.58 * (wz + 0.08)) ** 2)
            r = 0.74 + 0.22 * indirect
            g = 0.78 + 0.24 * indirect
            b = 0.82 + 0.21 * indirect
          }
          if (litSurface && night) {
            const lx = wx - lampLight[0],
              ly = wy - lampLight[1],
              lz = wz - lampLight[2]
            const axial = lx * lampAxis[0] + ly * lampAxis[1] + lz * lampAxis[2]
            const radialSq = Math.max(0, lx * lx + ly * ly + lz * lz - axial * axial)
            const spread = 0.19 + 0.78 * Math.max(axial, 0)
            const beam =
              (Math.exp(-radialSq / (spread * spread)) * clamp(1 + axial / 0.13, 0, 1)) /
              (1 + 0.48 * axial * axial)
            const warm = lampPower * (beam + 0.6 / (1 + 2.7 * (lx * lx + ly * ly + lz * lz)))
            const cool =
              (screenPower * smoothstep(-0.025, 0.35, wz - objects.project.z)) /
              (1 +
                1.4 *
                  ((0.69 * (wx - objects.project.x)) ** 2 +
                    (0.94 * (wy - objects.project.y)) ** 2 +
                    (0.72 * (wz - objects.project.z)) ** 2))
            const moon =
              0.65 /
              (1 +
                (0.64 * (wx + 2.84)) ** 2 +
                (0.66 * (wy - 2.12)) ** 2 +
                (0.54 * (wz + 0.08)) ** 2)
            if (vertices[i + 10] < -1.5) {
              const bounce = lampPower / (1 + 2.7 * (lx * lx + ly * ly + lz * lz))
              r += (0.23 + 0.23 * moon + 0.69 * bounce + 0.12 * cool - r) * night
              g += (0.27 + 0.3 * moon + 0.42 * bounce + 0.16 * cool - g) * night
              b += (0.34 + 0.39 * moon + 0.21 * bounce + 0.2 * cool - b) * night
            } else {
              r += (0.19 + 0.19 * moon + 1.03 * warm + 0.32 * cool - r) * night
              g += (0.25 + 0.29 * moon + 0.84 * warm + 0.43 * cool - g) * night
              b += (0.38 + 0.48 * moon + 0.58 * warm + 0.5 * cool - b) * night
            }
          }
          // The diffuser itself changes brightness even in daylight.
          if (litSurface) {
            const lx = wx - lampLight[0],
              ly = wy - lampLight[1],
              lz = wz - lampLight[2]
            const axial = lx * lampAxis[0] + ly * lampAxis[1] + lz * lampAxis[2]
            if (Math.abs(axial) < 0.002 && lx * lx + ly * ly + lz * lz < diffuserRadius ** 2) {
              const level = lampPower ? 1 : 0.4
              image.data.set([255 * level, 237 * level, 194 * level, 255], k * 4)
              continue
            }
          }
          if (source === editorPixels) {
            const panelX = (wx - objects.project.x) / objects.project.width + 0.5
            const panelY = (wy - objects.project.y) / objects.project.height + 0.5
            const wash = clamp(0.68 - panelX + 0.24 * panelY + 0.35 * matrix[2], 0, 1)
            const glass = 255 * (0.016 + (0.014 + 0.059 * (1 - night)) * wash * wash)
            const emission = (0.95 - 0.1 * (1 - matrix[8])) * screenPower
            image.data[k * 4] = source[offset] * emission + 0.83 * glass
            image.data[k * 4 + 1] = source[offset + 1] * emission + 0.92 * glass
            image.data[k * 4 + 2] = source[offset + 2] * emission + glass
            image.data[k * 4 + 3] = 255
            continue
          }
          if (vertices[i + 9] > 0.71 && vertices[i + 10] > 0.86) {
            r *= light
            g *= light
            b *= light
          }
          if (wy < 0.031) {
            const desk = ((wx - 0.12) / 2.3) ** 2 + ((wz + 0.98) / 0.88) ** 2
            const chair = ((wx + 0.68) / 0.59) ** 2 + ((wz - 0.77) / 0.52) ** 2
            const shade = 1 - 0.23 * Math.exp(-desk) - 0.3 * Math.exp(-chair)
            const ball = ((wx - floor.ball.x) / 0.19) ** 2 + ((wz - floor.ball.z) / 0.17) ** 2
            const contact = shade * (1 - 0.38 * Math.exp(-1.7 * ball))
            r *= contact
            g *= contact
            b *= contact
          }
          image.data[k * 4] = source[offset] * r
          image.data[k * 4 + 1] = source[offset + 1] * g
          image.data[k * 4 + 2] = source[offset + 2] * b
          image.data[k * 4 + 3] = 255
        }
    }
    ctx.putImageData(image, 0, 0)
  }
}
