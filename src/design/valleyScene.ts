import { Camera, Geometry, Mesh, Plane, Program, Renderer, Transform, Vec2, Vec3 } from 'ogl'

const fieldDepth = 150
const terrain = `
  float heightAt(vec2 p) {
    return sin(p.x * .045) * 2.2 + sin(p.y * .031 + p.x * .017) * 2.
      + sin(p.y * .013) * 3.5 + pow(min(abs(p.x), 60.) / 30., 2.) * 5.;
  }
`

const groundVertex = `
  precision highp float;
  attribute vec3 position;
  uniform mat4 modelViewMatrix, projectionMatrix;
  uniform float uTravel;
  uniform mediump float uDepth;
  varying mediump float vDistance, vHeight;

  ${terrain}

  void main() {
    vec3 point = vec3(position.x, 0., -position.y - (uDepth + 40.) * .5 + 12.);
    point.y = heightAt(vec2(point.x, point.z - uTravel)) - .15;
    vec4 viewPoint = modelViewMatrix * vec4(point, 1.);
    vDistance = -viewPoint.z;
    vHeight = point.y;
    gl_Position = projectionMatrix * viewPoint;
  }
`

const groundFragment = `
  precision mediump float;
  uniform float uDepth;
  varying float vDistance, vHeight;

  void main() {
    vec3 nearColor = vec3(.012, .016, .02);
    vec3 farColor = vec3(.05, .04, .075);
    float haze = smoothstep(uDepth * .25, uDepth * 1.05, vDistance) * .8;
    vec3 color = mix(nearColor, farColor, haze) + vec3(.01, .012, .01) * clamp(vHeight * .15, 0., 1.);
    gl_FragColor = vec4(color, 1.);
  }
`

const flowerVertex = `
  precision highp float;
  attribute vec3 position, color, details;
  uniform mat4 modelViewMatrix, projectionMatrix;
  uniform float uTravel, uTime, uDepth, uPointerWeight, uAspect, uScale, uDpr, uIntro, uLift;
  uniform vec2 uPointer;
  varying mediump vec3 vColor;
  varying mediump float vType, vSeed, vFade, vGlow;

  ${terrain}

  void main() {
    float seed = position.z;
    float kind = details.z;
    float z = mod(position.y + uTravel, uDepth) - uDepth - 8.;
    float worldZ = z - uTravel;
    vec3 point = vec3(position.x, heightAt(vec2(position.x, worldZ)) + details.y, z);

    if (kind > 1.5) {
      point.y += sin(uTime * .5 + seed * 40.) * .6;
      point.x += sin(uTime * .3 + seed * 20.) * 1.2;
    } else {
      point.x += sin(uTime * 1.2 + seed * 6.28 + worldZ * .2) * .06 * (1. + kind);
    }

    vec3 liftDirection = normalize(vec3(fract(seed * 17.3) - .5, .7 + fract(seed * 7.1), fract(seed * 29.7) - .5));
    point += liftDirection * uLift * (.6 + fract(seed * 91.) * .8) * (2.5 + fract(seed * 53.) * 5.);
    point.y += sin(uTime * .8 + seed * 30.) * .4 * uLift;

    vec4 viewPoint = modelViewMatrix * vec4(point, 1.);
    vec4 clip = projectionMatrix * viewPoint;
    float distanceFromCamera = max(-viewPoint.z, .01);
    float bloom = kind < .5 ? 1. - smoothstep(uDepth * .22, uDepth * .8, distanceFromCamera)
      : kind < 1.5 ? 1. - smoothstep(uDepth * .55, uDepth, distanceFromCamera) : 1.;
    bloom = max(bloom, uLift * .7) * smoothstep(0., 1., uIntro * 1.8 - seed * .8);

    vec2 fromPointer = clip.xy / max(abs(clip.w), .001) - uPointer;
    fromPointer.x *= uAspect;
    float radius = length(fromPointer);
    float push = uPointerWeight * exp(-radius * radius / .035) * .11;
    vec2 offset = fromPointer / max(radius, .0001) * push;
    offset.x /= uAspect;
    clip.xy += offset * clip.w;
    vGlow = uPointerWeight * exp(-radius * radius / .012);

    gl_Position = clip;
    gl_PointSize = max(1., min(details.x * bloom * uScale / distanceFromCamera * (1. + vGlow * .5), 90. * uDpr));
    vFade = (1. - smoothstep(uDepth * .4, uDepth * .98, distanceFromCamera))
      * smoothstep(.6, 2.2, distanceFromCamera) * smoothstep(0., .07, bloom);
    vColor = color;
    vType = kind;
    vSeed = seed;
  }
`

const flowerFragment = `
  precision mediump float;
  varying vec3 vColor;
  varying float vType, vSeed, vFade, vGlow;

  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float turn = vSeed * 6.2831;
    p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
    float radius = length(p);
    vec3 color;
    float alpha;

    if (vType < .5) {
      float edge = .42 + .5 * pow(abs(cos(2.5 * atan(p.y, p.x))), 1.4);
      float petal = 1. - smoothstep(edge - .18, edge, radius);
      float core = 1. - smoothstep(0., .24, radius);
      float halo = exp(-radius * radius * 2.6) * .35;
      color = vColor * petal * .95 + vec3(1., .96, .88) * core * .9 + vColor * halo;
      alpha = max(max(petal, core), halo);
    } else if (vType < 1.5) {
      float leaf = 1. - smoothstep(.6, 1., length(p * vec2(1., 2.8)));
      color = vColor * leaf * .55;
      alpha = leaf;
    } else {
      alpha = exp(-radius * radius * 5.);
      color = vColor * alpha * 1.2;
    }

    alpha *= vFade;
    if (alpha < .01) discard;
    color += (vColor * .8 + .25) * vGlow * alpha * 1.4;
    gl_FragColor = vec4(color * vFade, alpha);
  }
`

const starVertex = `
  precision highp float;
  attribute vec3 position;
  uniform mat4 projectionMatrix;
  uniform float uDpr;
  void main() {
    gl_Position = projectionMatrix * vec4(position, 1.);
    gl_PointSize = 1.2 * uDpr;
  }
`

const starFragment = `
  precision mediump float;
  void main() {
    float alpha = 1. - smoothstep(.15, .52, length(gl_PointCoord - .5));
    gl_FragColor = vec4(.96, .94, .89, alpha * .62);
  }
`

const flowerColors = [
  [1, 1, 1], [.96, .94, .89], [1, .76, .83], [.79, .74, 1], [.66, .83, 1],
]
const leafColors = [
  [.11, .37, .31], [.17, .49, .38], [.29, .42, .21], [.13, .28, .31],
]
const dustColor = [1, .96, .92]

function terrainHeight(x: number, z: number) {
  return Math.sin(x * .045) * 2.2 + Math.sin(z * .031 + x * .017) * 2
    + Math.sin(z * .013) * 3.5 + (Math.min(Math.abs(x), 60) / 30) ** 2 * 5
}

function valleyPath(travel: number) {
  return Math.sin(travel * .007) * 7 + Math.sin(travel * .019) * 2
}

function flowerColor(seed: number) {
  if (seed < .34) return flowerColors[0]
  if (seed < .56) return flowerColors[1]
  if (seed < .72) return flowerColors[2]
  if (seed < .88) return flowerColors[3]
  return flowerColors[4]
}

function flowers(compact: boolean) {
  const flowerCount = compact ? 7000 : 18000
  const leafCount = compact ? 9000 : 26000
  const total = flowerCount + leafCount + (compact ? 160 : 420)
  const spread = [46, 70, 30]
  const positions = new Float32Array(total * 3)
  const colors = new Float32Array(total * 3)
  const details = new Float32Array(total * 3)

  for (let index = 0; index < total; index++) {
    const kind = index < flowerCount ? 0 : index < flowerCount + leafCount ? 1 : 2
    const randomX = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
    const offset = index * 3
    positions[offset] = randomX * spread[kind]
    positions[offset + 1] = Math.random() * fieldDepth
    positions[offset + 2] = Math.random()

    if (kind === 0) {
      colors.set(flowerColor(Math.random()), offset)
      details.set([.16 + Math.random() * .28, .25 + Math.random() * .9, kind], offset)
    } else if (kind === 1) {
      colors.set(leafColors[index % leafColors.length], offset)
      details.set([.16 + Math.random() * .26, Math.random() * .35, kind], offset)
    } else {
      colors.set(dustColor, offset)
      details.set([.05 + Math.random() * .07, 1 + Math.random() * 6, kind], offset)
    }
  }

  return {
    position: { size: 3, data: positions },
    color: { size: 3, data: colors },
    details: { size: 3, data: details },
  }
}

function stars(compact: boolean) {
  const positions = new Float32Array((compact ? 500 : 1200) * 3)
  for (let index = 0; index < positions.length; index += 3) {
    const turn = Math.random() * Math.PI * 2
    const elevation = Math.random() * .55 + .05
    const radius = Math.cos(elevation) * 300
    positions[index] = Math.cos(turn) * radius
    positions[index + 1] = Math.sin(elevation) * 300
    positions[index + 2] = Math.sin(turn) * radius
  }
  return { position: { size: 3, data: positions } }
}

type ValleyFrame = {
  travel: number
  time: number
  intro: number
  lift: number
  pointer: Vec2
  pointerWeight: number
  look: Vec2
}

export function createValleyScene(canvas: HTMLCanvasElement, compact: boolean) {
  const options = { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' } as const
  if (!canvas.getContext('webgl', options)) return null

  const dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.75)
  const renderer = new Renderer({ ...options, canvas, dpr, webgl: 1 })
  const { gl } = renderer
  const scene = new Transform()
  const camera = new Camera(gl, { fov: 60, near: .1, far: 400 })
  const aim = new Vec3()
  const programs: Program[] = []
  const geometries: Geometry[] = []

  function dispose() {
    for (const geometry of geometries) geometry.remove()
    for (const program of programs) {
      program.remove()
      gl.deleteShader(program.vertexShader)
      gl.deleteShader(program.fragmentShader)
    }
  }

  function addLayer(geometry: Geometry, layer: ConstructorParameters<typeof Program>[1], mode?: number) {
    geometries.push(geometry)
    const program = new Program(gl, layer)
    programs.push(program)
    if (!gl.getProgramParameter(program.program, gl.LINK_STATUS)) throw new Error('Valley shader failed to link')
    const mesh = new Mesh(gl, { geometry, program, mode, frustumCulled: false })
    mesh.setParent(scene)
    return program
  }

  const depth = { value: fieldDepth }
  const travel = { value: 40 }
  const pixelRatio = { value: dpr }
  const field = {
    uDepth: depth,
    uTravel: travel,
    uDpr: pixelRatio,
    uTime: { value: 0 },
    uPointer: { value: new Vec2() },
    uPointerWeight: { value: 0 },
    uAspect: { value: 1 },
    uScale: { value: 1 },
    uIntro: { value: 0 },
    uLift: { value: 0 },
  }

  try {
    addLayer(new Geometry(gl, stars(compact)), {
      vertex: starVertex,
      fragment: starFragment,
      uniforms: { uDpr: pixelRatio },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }, gl.POINTS)
    addLayer(new Plane(gl, { width: 700, height: fieldDepth + 40, widthSegments: 160, heightSegments: 110 }), {
      vertex: groundVertex,
      fragment: groundFragment,
      uniforms: { uDepth: depth, uTravel: travel },
      cullFace: null,
    })
    const petals = addLayer(new Geometry(gl, flowers(compact)), {
      vertex: flowerVertex,
      fragment: flowerFragment,
      uniforms: field,
      transparent: true,
      depthWrite: false,
    }, gl.POINTS)
    petals.setBlendFunc(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE)
    gl.clearColor(0, 0, 0, 0)
  } catch (error) {
    dispose()
    throw error
  }

  return {
    resize(width: number, height: number) {
      renderer.setSize(width, height)
      camera.perspective({ aspect: width / height })
      field.uAspect.value = width / height
      field.uScale.value = height * dpr / (2 * Math.tan(Math.PI / 6))
    },
    render(frame: ValleyFrame) {
      travel.value = frame.travel
      field.uTime.value = frame.time
      field.uPointer.value = frame.pointer
      field.uPointerWeight.value = frame.pointerWeight
      field.uIntro.value = frame.intro
      field.uLift.value = frame.lift

      const descent = (1 - frame.intro) ** 3
      const x = valleyPath(frame.travel)
      const y = Math.max(terrainHeight(x, -frame.travel), terrainHeight(x, -frame.travel - 4)) + 2.4 + descent * 9
      camera.position.set(x, y, 0)
      camera.lookAt(aim.set(valleyPath(frame.travel + 25) + frame.look.x * 2.2, y - .9 - descent * 3 + frame.look.y * 1.1, -25))
      renderer.render({ scene, camera, sort: false })
    },
    dispose,
  }
}
