import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  SphereGeometry,
  ShaderMaterial,
  Mesh,
  CanvasTexture,
  InstancedMesh,
  Object3D,
  Group,
  RepeatWrapping,
  Vector3,
  MeshStandardMaterial,
  DirectionalLight,
  AmbientLight,
} from 'three'

// A small tile of leather grain, shared across the panels of the sphere.
function leather() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!
  const img = c.createImageData(512, 512)
  let seed = 493
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let j = 0; j < img.data.length; j += 4) {
    img.data[j] = rand() * 255
    img.data[j + 1] = rand() * 255
    img.data[j + 2] = rand() * 255
    img.data[j + 3] = 255
  }
  c.putImageData(img, 0, 0)
  for (let i = 0; i < 180; i++) {
    const x = rand() * 512,
      y = rand() * 512
    c.strokeStyle = 'rgba(250,220,180,.47)'
    c.lineWidth = 0.65
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + rand() * 24 - 12, y + rand() * 16 - 8)
    c.stroke()
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  return tex
}
function crest() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!
  c.translate(256, 256)
  c.rotate(0.48)
  c.fillStyle = c.strokeStyle = 'white'
  for (const r of [215, 231]) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.lineWidth = r === 215 ? 4 : 8
    c.stroke()
  }
  c.save()
  c.scale(5.1, 5.1)
  c.translate(-26, -25)
  c.fill(new Path2D('M11 2h13L13 42H0zm28 0h13L29 22l12 20H26L15 22z'))
  c.restore()
  for (let j = -1; j <= 1; j++) {
    c.save()
    c.translate(j * 49, 132 - Math.abs(j) * 6)
    c.scale(0.9, 0.9)
    c.fill(new Path2D('M0 -20L5 -6 20 -6 8 4 12 18 0 10 -12 18 -8 4 -20 -6 -5 -6Z'))
    c.restore()
  }
  return new CanvasTexture(canvas)
}
const vertexShader = `
varying vec3 eyeN;
varying vec3 local;
varying vec2 st;
void main(){
  local=position;
  eyeN=normalMatrix*normal;
  st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader = `
varying vec3 eyeN;
varying vec3 local;
varying vec2 st;
uniform sampler2D grain;
uniform sampler2D stamp;
uniform float pulse;
void main(){
 vec3 n=normalize(eyeN);
 vec3 detail=texture2D(grain,st*vec2(4.,2.)).rgb-.5;
 detail+=.45*(texture2D(grain,st*vec2(1.1,.55)).rgb-.5);
 vec3 h=normalize(n+detail*.14);
 float d=abs(local.y);
 float seam=smoothstep(.115,.130,d);
 float core=smoothstep(.002,.018,d);
 float shade=.61+.39*seam;
 shade*=.46+.54*core;
 shade*=1.-.35*exp(-pow(abs(d-.148)*145.,2.));
 vec3 key=normalize(vec3(-.65,.85,.56));
 float facing=clamp(dot(h,key),0.,1.);
 float fres=1.-clamp(n.z,0.,1.);
 float red=.20+.69*facing+.13*n.z;
 vec3 color=vec3(red,.014+.08*facing*facing,.036+.058*facing)*shade;
 color*=1.+.21*detail.x;
 color+=vec3(.24,.02,.006)*max(0.,n.x)*n.z;
 // Foil mark on the upper leather panel, repeated on the reverse.
 vec2 uv=vec2(local.x*sign(local.z), (local.y-.51)*1.16)/.52+.5;
 float foil=texture2D(stamp,uv).a;
 vec3 gold=mix(vec3(.63,.32,.08),vec3(1.,.88,.52),.5+.42*sin(local.y*23.+n.x*5.)+.09*detail.g);
 color=mix(color,gold*(.8+.25*facing),foil);
 float gloss=pow(max(dot(h,normalize(vec3(-.65+.08*pulse,.63,1.))),0.),55.);
 color+=vec3(1.,.91,.95)*(gloss*.59+pow(gloss,3.)*.48)*shade;
 vec3 light=normalize(vec3(.65,.72,.38));
 float cool=pow(max(0.,dot(light,h)),19.);
 color+=vec3(.72,.87,1.)*cool;
 color+=vec3(.18,.51,1.)*pow(fres,3.8)*max(.0,n.y-n.x*.6+.25);
 color+=vec3(1.,.42,.08)*pow(fres,3.6)*max(.0,n.x-n.y*.5);
 color+=vec3(.05,.14,.43)*pow(fres,3.7);
 gl_FragColor=vec4(color,1.);
}`
export function mount(el: HTMLButtonElement) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new Scene(),
    cam = new OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.1, 10)
  cam.position.z = 3
  const grain = leather(),
    stamp = crest()
  const mat = new ShaderMaterial({
    uniforms: { grain: { value: grain }, stamp: { value: stamp }, pulse: { value: 0 } },
    vertexShader,
    fragmentShader,
  })
  const ball = new Group()
  const surface = new Mesh(new SphereGeometry(1, 128, 96), mat)
  ball.add(surface)
  // Offset each row and follow the equator with individually raised cotton stitches.
  const thread = new MeshStandardMaterial({ color: 0xffe6bb, roughness: 0.68 })
  const count = 84,
    stitches = new InstancedMesh(new SphereGeometry(1, 10, 8), thread, count * 6)
  const needle = new Object3D(),
    axis = new Vector3(0, 1, 0)
  for (let row = 0; row < 6; row++)
    for (let j = 0; j < count; j++) {
      const a = ((j + row * 0.24) * 2 * Math.PI) / count,
        y = (row - 2.5) * 0.041
      const r = Math.sqrt(1 - y * y) + 0.006
      needle.position.set(Math.sin(a) * r, y, Math.cos(a) * r)
      needle.quaternion.setFromAxisAngle(axis, a)
      needle.rotateZ(0.19)
      needle.scale.set(0.038, 0.013, 0.014)
      needle.updateMatrix()
      stitches.setMatrixAt(row * count + j, needle.matrix)
    }
  ball.add(stitches)
  const light = new DirectionalLight(0xfff8e9, 3.1)
  light.position.set(-2, 3, 3)
  scene.add(ball, light, new AmbientLight(0xffe6dd, 0.72))
  const size = Math.min(900, Math.ceil(el.clientWidth * Math.max(1.6, devicePixelRatio)))
  renderer.setSize(size, size, false)
  el.appendChild(renderer.domElement)
  let x = 0,
    y = 0,
    spin = 0,
    tilt = 0,
    velocity = 0,
    last = 0,
    frame = 0,
    visible = true,
    down = false,
    travel = 0,
    px = 0,
    py = 0,
    time = 0
  const abort = new AbortController(),
    options = { signal: abort.signal }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
  })
  observer.observe(el)
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) return
      down = true
      travel = velocity = 0
      px = e.clientX
      py = e.clientY
      el.setPointerCapture(e.pointerId)
    },
    options,
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!e.isPrimary) return
      x = e.clientX / innerWidth - 0.5
      y = e.clientY / innerHeight - 0.5
      if (!down) return
      const dx = e.clientX - px,
        dy = e.clientY - py
      travel += Math.abs(dx) + Math.abs(dy)
      spin += dx * 0.014
      tilt += dy * 0.012
      velocity = Math.max(-0.19, Math.min(0.19, dx * 0.009))
      px = e.clientX
      py = e.clientY
    },
    options,
  )
  el.addEventListener(
    'lostpointercapture',
    () => {
      down = false
    },
    options,
  )
  el.addEventListener(
    'click',
    (e) => {
      if (!e.detail || travel < 4) velocity = 0.42
    },
    options,
  )
  el.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        velocity = e.key === 'ArrowRight' ? 0.1 : -0.1
      }
    },
    options,
  )
  function render(t: number) {
    frame = requestAnimationFrame(render)
    if (!visible || document.hidden || t - last < (down || Math.abs(velocity) > 0.01 ? 15 : 32))
      return
    const dt = Math.min(2, (t - last) / 16.67)
    last = t
    time += dt * 0.006
    if (!down) {
      spin += velocity * dt
      velocity *= Math.pow(0.935, dt)
      tilt *= Math.pow(0.95, dt)
    }
    const z = 0.67 + 0.12 * Math.sin(time),
      angle = 0.23 + 0.065 * Math.sin(time * 0.8) + tilt
    ball.rotation.set(angle, spin + 0.15 * Math.sin(time * 0.55), z, 'ZXY')
    ball.position.x += (x * 0.042 - ball.position.x) * 0.08
    ball.position.y += (-y * 0.05 - ball.position.y) * 0.08
    mat.uniforms.pulse.value = Math.sin(time) + x
    renderer.render(scene, cam)
    el.classList.add('ready')
  }
  render(50)
  return () => {
    abort.abort()
    observer.disconnect()
    cancelAnimationFrame(frame)
    stitches.dispose()
    stitches.geometry.dispose()
    thread.dispose()
    mat.dispose()
    surface.geometry.dispose()
    grain.dispose()
    stamp.dispose()
    renderer.dispose()
    renderer.domElement.remove()
    el.classList.remove('ready')
  }
}
