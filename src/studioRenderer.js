import { diffuserRadius, lampAxis, lampLight } from './taskLamp'
import { globeCenter, objects, shelfTop } from './studioObjects'
import { createWindowSky } from './windowView'
import { HOME, clamp, smoothstep } from './studioCamera'
import { createDepthPass, createProgram, sunDirection } from './studioDepth'
import { floorLight } from './studioTextures'

const vertexSource = `
  attribute vec3 position, normal, color;
  attribute vec2 uv;
  uniform highp mat3 camera;
  uniform highp vec3 centre;
  uniform highp vec2 scale;
  varying vec3 world, tint, surfaceNormal;
  varying vec2 texcoord;
  void main() {
    world = position;
    vec3 v = camera * (position-centre);
    gl_Position = vec4(v.xy*scale, -v.z/96., 1.);
    surfaceNormal = normal;
    tint = color;
    texcoord = uv;
  }`

const fragmentSource = `
  precision highp float;
  uniform sampler2D atlas, sky, editor;
  uniform sampler2D viewMap, sunMap, lampMap;
  uniform mat4 sunMapMatrix, lampMapMatrix;
  uniform mat3 camera;
  uniform vec3 centre;
  uniform vec2 scale, ballCenter;
  uniform float night, lampPower, screenPower;
  varying vec3 world, tint, surfaceNormal;
  varying vec2 texcoord;

  float depthAt(sampler2D map, vec2 uv) {
    return dot(texture2D(map, uv).rg, vec2(1.,1./255.));
  }
  float noise(vec2 p) {
    return fract(52.982 * fract(dot(p,vec2(.06711056,.00583715))));
  }
  // Rotate the disk per pixel to avoid stripes in the penumbra.
  const mat2 turn = mat2(-.73737,.67549,-.67549,-.73737);
  float visibility(sampler2D map, vec4 clip, vec2 disk, float radius, float bias) {
    vec3 p = clip.xyz / clip.w * .5 + .5;
    if (clip.w <= 0. || max(abs(p.x-.5),abs(p.y-.5)) >= .5 || p.z > 1.) return 0.;
    float light = 0.;
    for (int i = 0; i < 12; i++) {
      float r = sqrt((float(i)+.5)/12.);
      float d = depthAt(map,p.xy+disk*(r*radius));
      light += step(p.z - bias*(.25+r),d);
      disk = turn*disk;
    }
    return light / 12.;
  }
  // Orthographic projection lets us measure the separation of two samples
  // directly in room units. Reject distant surfaces behind silhouettes.
  float ambientOcclusion(vec3 n, vec2 disk) {
    vec3 p = camera*(world-centre);
    vec3 normal = camera*n;
    float shade = 0.;
    for (int i = 0; i < 18; i++) {
      float f = (float(i)+.5)/18.;
      vec2 offset = disk*(.013+.32*f*f);
      float depth = depthAt(viewMap,.5+.5*scale*(p.xy+offset));
      vec3 delta = vec3(offset,12.-24.*depth-p.z);
      float dist = length(delta);
      float horizon = max(0.,dot(normal,delta)-.004)/dist;
      shade += horizon*(1.-smoothstep(.02,.54,dist));
      disk = turn*disk;
    }
    return 1.-min(.52,shade*.072);
  }
  float falloff(vec3 offset) {
    return 1./(1.+dot(offset,offset));
  }
  float softPatch(vec2 offset) {
    return exp(-dot(offset,offset));
  }
  void main() {
    vec3 eye = vec3(camera[0].z,camera[1].z,camera[2].z);
    if (texcoord.x > .52 && texcoord.y >= 0. && texcoord.y < .32) {
      vec2 uv = (texcoord*2048.-vec2(1080.,0.))/vec2(940.,640.);
      vec3 outside = texture2D(sky,uv).rgb;
      float reflection = smoothstep(.37,.98,uv.x+.28*uv.y)*(.08+.075*eye.z);
      gl_FragColor = vec4(mix(outside,mix(vec3(.94,.98,1.),vec3(.14,.2,.30),night),reflection),1.);
      return;
    }
    if (texcoord.x >= 0. && texcoord.x < .51 && texcoord.y >= 0. && texcoord.y < .22) {
      vec3 display = texture2D(editor,texcoord*vec2(2.,4.)).rgb;
      vec2 glass = texcoord*vec2(2.,2048./440.);
      float wash = clamp(.42-glass.x-.32*glass.y+.59*eye.x,0.,1.);
      float shine = .014 + mix(.16,.038,night)*wash;
      gl_FragColor = vec4(display*(.92+.1*eye.z)*screenPower + shine*vec3(.74,.89,1.),1.);
      return;
    }

    // Negative V on textured surfaces selects fur in the static atlas.
    bool coat = texcoord.x >= 0. && texcoord.y < 0.;
    vec3 base = texcoord.x < 0. ? tint : texture2D(atlas,abs(texcoord)).rgb;
    vec3 n = surfaceNormal/max(length(surfaceNormal),.001);
    if (dot(n,eye)<0.) n = -n;
    float grain = noise(gl_FragCoord.xy);
    float angle = grain*2.40;
    vec2 disk = vec2(cos(angle),sin(angle));
    float ao = ambientOcclusion(n,disk);
    bool plaster = texcoord.y < -1.5;
    bool floorboard = world.y < .047 && texcoord.x >= 0.;
    float corner = min(max(world.z+2.215,0.),max(world.x+2.975,0.));
    if (plaster) {
      float seam = abs(n.x)>.5 ? world.z+2.215 : world.x+2.975;
      ao *= 1.-.13*exp(-max(0.,seam)*3.)-.18*exp(-world.y*2.);
      if (n.x>.9) {
        // Soft occlusion on the reveal follows the gathered linen and hem.
        float spread = smoothstep(.04,1.14,abs(world.y-1.56));
        float center = 1.76-spread*mix(.14,.30,step(1.56,world.y));
        float distanceToPanel = abs(abs(world.z+.05)-center);
        float curtain = 1.-smoothstep(.04+.16*spread,.40+.29*spread,distanceToPanel);
        ao *= 1.-.17*curtain*smoothstep(.19,.61,world.y)*(1.-smoothstep(3.17,3.49,world.y));
      }
      base += (grain-.5)*.006;
    }
    if (floorboard) {
      vec2 contact = (world.xz-vec2(${floorLight.x},${floorLight.z}))*${floorLight.pixels}.;
      // Leave a gutter for the lower mip levels at grazing angles.
      vec2 farEdge = vec2(${floorLight.width}.,${floorLight.height}.)-16.;
      ao *= texture2D(atlas,clamp(contact,vec2(12.),farEdge)/2048.).r;
      float ball = softPatch((world.xz-ballCenter)/vec2(.138,.135));
      ao *= 1.-.44*ball-.27*exp(-corner*6.);
    }
    if (world.z < -2.205) {
      float monitor = softPatch((world.xy-vec2(.06,1.98))/vec2(1.54,.87));
      float shelf = softPatch((world.xy-vec2(1.61,${shelfTop}-.15))/vec2(1.04,.19));
      ao *= 1.-.24*monitor-.28*shelf;
    }
    // Sky fill through the opening, warm light returned by the timber floor.
    vec3 windowRay = vec3(-2.97,2.12,-.08)-world;
    float windowFill = falloff(windowRay*vec3(.34,.62,.54));
    float facing = max(0.,dot(n,normalize(windowRay)));
    float up = .5+.5*n.y;
    float horizon = smoothstep(-.08,1.2,world.y);
    vec3 ambient = mix(vec3(.55,.45,.37),vec3(.86,.885,.93),up);
    ambient *= .84+.16*horizon;
    ambient += windowFill*(.16+.38*facing)*vec3(.78,.93,1.);
    float returnLight = smoothstep(-.2,.85,n.z);
    if (plaster) returnLight = .52+.35*returnLight;
    ambient += vec3(.13,.115,.094)*returnLight;
    if (plaster) {
      ambient += vec3(.12,.108,.08)*exp(-abs(world.y-1.9)*.76);
      ambient *= 1.-.095*smoothstep(2.4,5.4,world.y);
    }
    vec3 sun = normalize(vec3(${sunDirection.join(',')}));
    float incidence = max(0.,dot(n,sun));
    float radius = .002+.0029*max(0.,world.x+3.);
    float direct = 0.;
    if (incidence>.001) {
      direct = visibility(sunMap,sunMapMatrix*vec4(world,1.),disk,radius,
        .00065+.36*radius/max(.16,incidence));
    }
    float diffuse = direct*sqrt(incidence);
    vec3 daylight = ambient*ao + diffuse*vec3(.8,.62,.39);

    vec3 lamp = world-vec3(${lampLight.join(',')});
    vec3 axis = vec3(${lampAxis.join(',')});
    float axial = dot(lamp,axis);
    vec3 radial = lamp-axial*axis;
    float spread = .14+.87*max(axial,0.);
    float beam = exp(-dot(radial,radial)/(spread*spread))*smoothstep(-.06,.12,axial);
    float bounce = falloff(1.22*lamp);
    float lampFace = max(0.,dot(n,normalize(-lamp)));
    float lit = 0.;
    if (lampPower*beam*lampFace>.002 && axial>.08) {
      lit = visibility(lampMap,lampMapMatrix*vec4(world,1.),disk,.013,
        .0004+.0038/(axial*max(.28,lampFace)));
    }
    float spot = lampPower*beam*lit*lampFace/(.72+.63*dot(lamp,lamp));
    vec3 monitor = world-vec3(${objects.project.x},${objects.project.y},${objects.project.z});
    float glow = screenPower*falloff(monitor*vec3(.83,1.17,.88));
    float screen = glow*smoothstep(-.06,.24,monitor.z)*(.38+.62*max(0.,dot(n,normalize(-monitor))));
    vec3 skyLight = vec3(.19,.26,.405)*(.67+.38*up);
    skyLight += (.43+facing)*windowFill*vec3(.14,.28,.43);
    vec3 warm = lampPower*bounce*(.68+.34*lampFace)*vec3(1.22,.68,.305);
    vec3 spill = screen*vec3(.48,.70,.95)+glow*vec3(.04,.10,.18);
    // A recessed strip washes the wall and the right end of the desk.
    vec3 led = world-vec3(clamp(world.x,.76,2.46),${shelfTop}-.11,-1.92);
    float strip = smoothstep(-.09,.13,-led.y)*falloff(led*vec3(4.,1.26,2.25));
    warm += lampPower*strip*vec3(1.38,.80,.29)*(.88+.4*n.y);
    warm += lampPower*falloff(led*vec3(2.1,2.8,3.))*vec3(.19,.125,.06);
    vec3 globe = world-vec3(${globeCenter.join(',')});
    warm += lampPower*falloff(3.7*globe)*vec3(1.24,.72,.25);
    // Warm return from the wooden desktop falls across the cabinet and bedding.
    vec3 edge = world-vec3(clamp(world.x,-1.8,2.42),1.3,-.14);
    warm += lampPower*falloff(edge*vec3(1.45,1.2,1.65))*vec3(.36,.206,.083)*(.56+.44*up);
    vec3 evening = (skyLight+warm+spill)*ao + diffuse*vec3(.11,.20,.32);
    vec3 light = mix(daylight,evening,night)+spot*mix(.4,1.,night)*vec3(1.35,.94,.48);

    // Broad fabric sheen, smaller reflections on enamel, glazed clay and metal.
    bool enamel = abs(texcoord.x+3.)<.1;
    bool cloth = abs(texcoord.x+4.)<.1;
    float hair = 1.-step(.1,abs(texcoord.x+2.));
    float gloss = plaster ? 0. : floorboard ? .32 : 1.;
    vec3 halfWindow = normalize(normalize(windowRay)+eye);
    float highlight = pow(max(0.,dot(n,halfWindow)),mix(28.,6.,hair));
    float rim = pow(1.-clamp(dot(n,eye),0.,1.),3.);
    float warmGloss = pow(max(0.,dot(n,normalize(eye-normalize(lamp)))),32.);
    vec3 reflected = vec3(.82,.93,1.)*windowFill*(.15*highlight+.06*rim)*mix(1.,.59,night);
    reflected += vec3(1.,.78,.42)*(.36*warmGloss+.13*rim)*lampPower*bounce;
    reflected += vec3(.56,.79,1.)*rim*screen*.25;
    if (enamel) {
      // Reflect the rectangular opening in curved surfaces, including the sash.
      vec3 ray = reflect(-eye,n);
      vec2 hit = world.yz + ray.yz*(world.x+2.97)/max(.001,-ray.x);
      vec2 edge = smoothstep(vec2(.7,.95),vec2(1.21,1.58),abs(hit-vec2(2.12,-.08)));
      float window = (1.-max(edge.x,edge.y))*(.52+.48*smoothstep(0.,.14,abs(hit.y+.08)));
      reflected += window*vec3(.155,.18,.20)*mix(1.,.32,night);
      reflected += lampPower*bounce*warmGloss*vec3(.58,.43,.26);
    }
    if (cloth) {
      reflected *= .6;
      reflected += rim*(.034+.12*windowFill)*vec3(.78,.89,1.);
      base *= 1.+(grain-.5)*.055;
    }
    if (coat || texcoord.x < -5.5) {
      // Soft forward scattering at the tips of the coat.
      reflected *= .22;
      reflected += rim*(.11+.26*windowFill)*mix(vec3(1.,.85,.62),vec3(.58,.67,.88),night);
    }
    vec3 shaded = base*light + reflected*gloss*ao;
    float bulb = lampPower*night;
    if (abs(texcoord.x+5.)<.1) {
      shaded = mix(shaded,vec3(1.33,1.015,.69)-rim*vec3(.06,.16,.24),bulb);
    } else {
      vec3 fromGlobe = camera*globe;
      shaded += bulb*softPatch(fromGlobe.xy/.28)*smoothstep(-.18,.03,-fromGlobe.z)*vec3(.27,.13,.033);
    }
    if (length(radial)<${diffuserRadius} && abs(axial)<.002)
      shaded = mix(base*mix(.67,.24,night),vec3(1.,.966,.80),lampPower);
    vec3 fromLamp = camera*lamp;
    float halo = softPatch(fromLamp.xy/vec2(.32,.20))*smoothstep(-.03,.07,-fromLamp.z);
    shaded += halo*night*lampPower*vec3(.16,.09,.027);
    // Roll the highlights off gently, retaining colour in the sunlit wood.
    vec3 excess = max(shaded-.83,0.);
    shaded = min(shaded,vec3(.83)) + .17*(1.-exp(-excess/.17));
    gl_FragColor = vec4(shaded+(grain-.5)*.003,1.);
  }`

export function gpuRenderer(canvas, vertices, atlas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true })
  if (!gl) return null
  const program = createProgram(gl, vertexSource, fragmentSource)
  if (!program) return null
  gl.useProgram(program)
  const depth = createDepthPass(gl, program, vertices.length / 12)
  if (!depth) {
    gl.useProgram(null)
    gl.deleteProgram(program)
    return null
  }
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW)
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
    ['camera', 'centre', 'scale', 'night', 'lampPower', 'screenPower', 'ballCenter'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  )
  return {
    screenScale,
    update(start, data) {
      gl.bufferSubData(gl.ARRAY_BUFFER, start * 4, data)
      depth.invalidate()
    },
    draw(view, night, editor, lampPower, screenPower, floor, seconds) {
      const { matrix, centre, sx, sy } = view
      depth.draw(matrix, centre, sx, sy, lampPower)
      if (editor) {
        gl.activeTexture(gl.TEXTURE2)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, editor)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.activeTexture(gl.TEXTURE1)
      }
      if (windowSky.paint(night, seconds, matrix[6] + Math.sin(HOME.yaw), matrix[5]))
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, windowSky.canvas)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(uniforms.camera, false, matrix)
      gl.uniform3fv(uniforms.centre, centre)
      gl.uniform2f(uniforms.scale, sx, sy)
      gl.uniform1f(uniforms.night, night)
      gl.uniform1f(uniforms.lampPower, lampPower)
      gl.uniform1f(uniforms.screenPower, screenPower)
      gl.uniform2f(uniforms.ballCenter, floor.ball.x, floor.ball.z)
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 12)
    },
    dispose() {
      depth.dispose()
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
  const sky = createWindowSky({ willReadFrequently: true })
  const colorChannels = [6, 7, 8]
  let editorPixels, skyPixels
  return function draw(view, night, editor, lampPower, screenPower, floor, seconds) {
    const { matrix, centre, sx, sy } = view
    if (editor) editorPixels = editor.getContext('2d').getImageData(0, 0, 1024, 440).data
    if (sky.paint(night, seconds, matrix[6] + Math.sin(HOME.yaw), matrix[5]))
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
      const plaster = vertices[i + 10] < -1.5
      const coat = vertices[i + 9] >= 0 && vertices[i + 10] < 0
      const surfaceLight = plaster ? 0.96 + (light - 0.88) * 0.28 : light
      const sunFace = Math.max(0, (
        sunDirection[0] * vertices[i + 3] +
        sunDirection[1] * vertices[i + 4] +
        sunDirection[2] * vertices[i + 5]
      ) / Math.hypot(...sunDirection))
      const fill = colorChannels.map((k) => vertices[i + k] * surfaceLight * 255)
      const gradient = vertices[i + 9] < 0 && colorChannels.some(
        (k) => vertices[i + k] !== vertices[i + k + 12] || vertices[i + k] !== vertices[i + k + 24],
      )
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
          if (gradient) {
            // Match the GPU's interpolated tabby markings and cushion shading.
            for (let channel = 0; channel < 3; channel++) {
              const c = i + colorChannels[channel]
              fill[channel] = (t * vertices[c] + u * vertices[c + 12] + v * vertices[c + 24]) *
                surfaceLight * 255
            }
          } else if (vertices[i + 9] >= 0) {
            let tx = Math.floor(
              atlas.width * (t * vertices[i + 9] + u * vertices[i + 21] + v * vertices[i + 33]),
            )
            const textureV = t * vertices[i + 10] + u * vertices[i + 22] + v * vertices[i + 34]
            let ty = Math.floor(atlas.height * Math.abs(textureV))
            if (coat) {
              const texel = 4 * (ty * atlas.width + tx)
              for (let channel = 0; channel < 3; channel++)
                fill[channel] = pixels[texel + channel] * surfaceLight
            } else if (tx >= 1080 && ty < 640) {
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
          const litSurface = coat || vertices[i + 9] < 0 || vertices[i + 10] > 0.32
          if (litSurface) {
            const indirect =
              1 /
              (1 + (0.4 * (wx + 2.84)) ** 2 + (0.59 * (wy - 2.12)) ** 2 + (0.58 * (wz + 0.08)) ** 2)
            // Intersect the light ray with the window and the desk without a GPU shadow map.
            const windowY = wy + (wx + 3) * sunDirection[1]
            const windowZ = wz + (wx + 3) * sunDirection[2]
            const edge = Math.min(0.9 - Math.abs(windowY - 2.12), 1.25 - Math.abs(windowZ + 0.08))
            const toDesk = (1.295 - wy) / sunDirection[1]
            const blocked = toDesk > 0 && Math.abs(wx - toDesk - 0.12) < 2.37 &&
              Math.abs(wz + toDesk * sunDirection[2] + 0.98) < 0.87
            const sunlight = blocked ? 0 : sunFace * smoothstep(-0.05, 0.05, edge)
            r = 0.81 + 0.23 * indirect + 0.67 * sunlight
            g = 0.81 + 0.25 * indirect + 0.52 * sunlight
            b = 0.82 + 0.28 * indirect + 0.32 * sunlight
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
            if (plaster) {
              const bounce = lampPower / (1 + 2.7 * (lx * lx + ly * ly + lz * lz))
              r += (0.23 + 0.23 * moon + 0.69 * bounce + 0.12 * cool - r) * night
              g += (0.27 + 0.3 * moon + 0.42 * bounce + 0.16 * cool - g) * night
              b += (0.34 + 0.39 * moon + 0.21 * bounce + 0.2 * cool - b) * night
            } else {
              r += (0.19 + 0.19 * moon + 1.03 * warm + 0.32 * cool - r) * night
              g += (0.25 + 0.29 * moon + 0.84 * warm + 0.43 * cool - g) * night
              b += (0.38 + 0.48 * moon + 0.58 * warm + 0.5 * cool - b) * night
            }
            if (lampPower) {
              const strip = night * smoothstep(0, 0.13, shelfTop - 0.1 - wy) /
                (1 + (4 * (wx - clamp(wx, 0.76, 2.46))) ** 2 +
                  (1.26 * (wy - shelfTop + 0.11)) ** 2 + (2.25 * (wz + 1.92)) ** 2)
              const globe = night / (1 + 13.69 * ((wx - globeCenter[0]) ** 2 +
                (wy - globeCenter[1]) ** 2 + (wz - globeCenter[2]) ** 2))
              const bounce = night / (1 + (1.45 * (wx - clamp(wx, -1.8, 2.42))) ** 2 +
                (1.2 * (wy - 1.3)) ** 2 + (1.65 * (wz + 0.14)) ** 2)
              r += 1.08 * strip + 1.24 * globe + 0.31 * bounce
              g += 0.64 * strip + 0.72 * globe + 0.18 * bounce
              b += 0.25 * strip + 0.25 * globe + 0.075 * bounce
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
          if (plaster) {
            const seam = Math.abs(vertices[i + 3]) > 0.5 ? wz + 2.215 : wx + 2.975
            const shade = 1 - 0.22 * Math.exp(-3 * Math.max(seam, 0)) - 0.17 * Math.exp(-wy * 2)
            r *= shade
            g *= shade
            b *= shade
          }
          if (wy < 0.047 && vertices[i + 9] >= 0) {
            const tx = Math.floor((wx - floorLight.x) * floorLight.pixels)
            const ty = Math.floor((wz - floorLight.z) * floorLight.pixels)
            const shade = tx >= 0 && tx < floorLight.width && ty >= 0 && ty < floorLight.height
              ? pixels[(ty * atlas.width + tx) * 4] / 255
              : 1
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
