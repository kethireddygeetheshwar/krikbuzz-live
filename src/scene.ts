import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  SphereGeometry,
  MeshBasicMaterial,
  TextureLoader,
  Mesh,
  SRGBColorSpace,
} from 'three'
// Project the original front photograph onto the hemisphere facing the camera.
export function mount(el: HTMLDivElement) {
  const gl = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new Scene(),
    camera = new OrthographicCamera(-1.02, 1.02, 1.02, -1.02, 0.1, 10)
  camera.position.z = 3
  const geo = new SphereGeometry(1, 96, 64)
  const { position, uv } = geo.attributes
  for (let j = 0; j < position.count; j++)
    uv.setXY(j, 0.5 + 0.494 * position.getX(j), 0.5 + 0.494 * position.getY(j))
  const tex = new TextureLoader().load('/ball.webp', () => {
    el.classList.add('ready')
  })
  tex.colorSpace = SRGBColorSpace
  const mat = new MeshBasicMaterial({ map: tex })
  const mesh = new Mesh(geo, mat)
  scene.add(mesh)
  gl.setSize(740, 740, false)
  el.appendChild(gl.domElement)
  let x = 0,
    y = 0,
    last = 0,
    frame = 0,
    visible = true
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
  })
  observer.observe(el)
  function move(e: PointerEvent) {
    x = e.clientX / innerWidth - 0.5
    y = e.clientY / innerHeight - 0.5
  }
  window.addEventListener('pointermove', move)
  function render(t: number) {
    frame = requestAnimationFrame(render)
    if (!visible || t - last < 40) return
    last = t
    mesh.rotation.z = 0.13 * Math.sin(t * 0.00032)
    mesh.rotation.y += (0.075 * Math.cos(t * 0.00041) + x * 0.12 - mesh.rotation.y) * 0.09
    mesh.rotation.x += (0.06 * Math.sin(t * 0.00034) + y * 0.14 - mesh.rotation.x) * 0.09
    camera.position.x += (x * 0.034 - camera.position.x) * 0.08
    gl.render(scene, camera)
  }
  render(0)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    window.removeEventListener('pointermove', move)
    mat.dispose()
    tex.dispose()
    geo.dispose()
    gl.dispose()
    gl.domElement.remove()
    el.classList.remove('ready')
  }
}
