import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  MirroredRepeatWrapping,
  PlaneGeometry,
  RepeatWrapping,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Ball } from './game'

// Coordinates in metres. Path is an illustrative delivery, not measured tracking.
export function trajectory(ball: Ball, t: number) {
  const wicket = ball.wicketType === 'bowled'
  const through = ball.extraType === 'wide' || ball.extraType === 'bye'
  const side = ball.seq % 2 ? 1 : -1
  const x =
    wicket || ball.wicketType === 'lbw'
      ? 0
      : ball.extraType === 'wide'
        ? 1.3
        : 0.18 + (ball.seq % 4) * 0.07
  const end = wicket ? -10.05 : -8.7
  const bounce = 0.63 + (ball.seq % 5) * 0.028
  const delivery = t / 0.62
  if (delivery <= 1) {
    const v = delivery / bounce,
      f = (delivery - bounce) / (1 - bounce)
    const y =
      v <= 1
        ? 2.13 * (1 - v) + 0.29 * v * (1 - v)
        : (0.53 + 0.06 * (ball.seq % 3)) * f + 0.12 * f * (1 - f)
    return new Vector3(
      0.52 * (1 - delivery) + side * x * delivery,
      0.065 + y,
      8.9 + (end - 8.9) * delivery,
    )
  }
  const u = (t - 0.62) / 0.38,
    height = 0.595 + 0.06 * (ball.seq % 3)
  if (wicket || ball.wicketType === 'lbw')
    return new Vector3(0.35 * u, Math.max(0.065, height * (1 - u * u)), end - 0.6 * u)
  if (through)
    return new Vector3(side * x + 0.25 * u, height + 0.75 * u - 0.54 * u * u, end - 7 * u)
  const big = ball.batterRuns === 6 || ball.wicketType === 'caught'
  if (big) return new Vector3(side * 9 * u, height + 10 * u - 4.8 * u * u, end + 13 * u)
  const len = [1.3, 6, 8, 10, 14][ball.totalRuns] || 3
  const y = height + u * (ball.totalRuns ? 1.25 : 0.13) - 3.8 * u * u
  return new Vector3(
    side * len * u * 0.9,
    Math.max(0.065, y >= 0 ? y : Math.abs(Math.sin(y * 3)) * 0.15),
    end + len * u * 0.84,
  )
}
function texture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  paint(c)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
function noise(c: CanvasRenderingContext2D) {
  const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height)
  for (let n = 0; n < img.data.length; n += 4) {
    const d = Math.random() * 32 - 16
    for (let j = 0; j < 3; j++) img.data[n + j] += d
  }
  c.putImageData(img, 0, 0)
}
export function stadium(host: HTMLDivElement) {
  const gl = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  gl.setPixelRatio(Math.min(1.8, devicePixelRatio))
  host.append(gl.domElement)
  const scene = new Scene(),
    camera = new PerspectiveCamera(34, 1, 0.1, 180)
  scene.background = new Color('#07182d')
  const grass = texture(1024, 1024, (c) => {
    for (let j = 0; j < 32; j++) {
      c.fillStyle = j % 2 ? '#11553c' : '#237349'
      c.fillRect(j * 32, 0, 32, 1024)
    }
    const shade = c.createRadialGradient(512, 512, 70, 512, 512, 520)
    shade.addColorStop(0, '#b0e54232')
    shade.addColorStop(1, '#001e3366')
    c.fillStyle = shade
    c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#ffffffb5'
    c.lineWidth = 1.4
    c.setLineDash([5, 5])
    c.beginPath()
    c.ellipse(512, 512, 185, 250, 0, 0, Math.PI * 2)
    c.stroke()
    noise(c)
  })
  const pitch = texture(256, 1536, (c) => {
    c.fillStyle = '#c8a16b'
    c.fillRect(0, 0, 256, 1536)
    for (let i = 0; i < 4000; i++) {
      c.fillStyle = Math.random() > 0.5 ? '#93593116' : '#ffeead19'
      c.fillRect(Math.random() * 256, Math.random() * 1536, Math.random() * 7, Math.random() * 17)
    }
    for (const y of [0, 1536]) {
      c.save()
      c.translate(128, y)
      if (y) c.rotate(Math.PI)
      c.fillStyle = '#fffde9'
      c.fillRect(-108, 115, 216, 5)
      c.fillRect(-98, 35, 196, 4)
      for (const x of [-98, 94]) c.fillRect(x, 0, 4, 158)
      c.restore()
    }
    noise(c)
  })
  function flat(w: number, d: number, tex: CanvasTexture, y: number) {
    const m = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: tex }))
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    scene.add(m)
  }
  flat(160, 160, grass, 0)
  flat(4.1, 21, pitch, 0.016)
  const stands = new TextureLoader().load('/stadium.webp', () => {
    dirty = true
  })
  stands.colorSpace = SRGBColorSpace
  stands.wrapS = MirroredRepeatWrapping
  stands.repeat.x = 4
  const panorama = new Mesh(
    new CylinderGeometry(70, 70, 35, 128, 1, true),
    new MeshBasicMaterial({ map: stands, side: BackSide }),
  )
  panorama.position.y = 14.2
  panorama.rotation.y = 0.23
  scene.add(panorama)
  const ads = texture(1024, 48, (c) => {
    c.fillStyle = '#0a1835'
    c.fillRect(0, 0, 1024, 48)
    c.fillStyle = '#baff45'
    c.fillRect(510, 0, 514, 48)
    c.font = 'italic 950 35px Arial'
    c.textAlign = 'center'
    for (let j = 0; j < 4; j++) {
      c.fillStyle = j < 2 ? '#ffffff' : '#061321'
      c.fillText('KRIKBUZZ LIVE', 128 + 256 * j, 36, 217)
    }
  })
  ads.wrapS = RepeatWrapping
  ads.repeat.x = 15
  const rail = new Mesh(
    new CylinderGeometry(64, 64, 1.25, 128, 1, true),
    new MeshBasicMaterial({ map: ads, side: BackSide }),
  )
  rail.scale.x = -1
  rail.position.y = 0.62
  scene.add(rail)
  const rope = new Mesh(
    new RingGeometry(61.6, 61.85, 128),
    new MeshBasicMaterial({ color: '#e9f8fa' }),
  )
  rope.rotation.x = -Math.PI / 2
  rope.position.y = 0.02
  scene.add(rope)
  const sun = new DirectionalLight(0xfff7df, 2.8)
  sun.position.set(-3, 6, 5)
  scene.add(sun, new AmbientLight(0xa3bdff, 1.7))
  const marker = new Mesh(
    new RingGeometry(0.28, 0.318, 32),
    new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthTest: false }),
  )
  marker.renderOrder = 3
  scene.add(marker)
  const pegs = new MeshStandardMaterial({ color: '#283694', roughness: 0.56 })
  const glow = new MeshBasicMaterial({ color: '#bdfc49' })
  const bails = new Group()
  const rod = new CylinderGeometry(0.038, 0.038, 0.8, 14),
    band = new CylinderGeometry(0.04, 0.04, 0.084, 14)
  for (const z of [-10.05, 10.05]) {
    for (const x of [-0.15, 0, 0.15]) {
      const cast = new Mesh(
        new PlaneGeometry(0.065, 1.12),
        new MeshBasicMaterial({ transparent: true, opacity: 0.28, color: '#422915' }),
      )
      cast.rotation.order = 'YXZ'
      cast.rotation.x = -Math.PI / 2
      cast.rotation.y = -0.68
      cast.position.set(x + 0.35, 0.022, z - 0.44)
      scene.add(cast)
      const stick = new Mesh(rod, pegs)
      stick.position.set(x, 0.414, z)
      scene.add(stick)
      for (const h of [0.19, 0.68, 0.79]) {
        const ring = new Mesh(band, glow)
        ring.position.set(x, h, z)
        scene.add(ring)
      }
    }
    for (const x of [-0.078, 0.078]) {
      const bail = new Mesh(new BoxGeometry(0.15, 0.043, 0.045), glow)
      bail.position.set(x, 0.847, z)
      if (z < 0) bails.add(bail)
      else scene.add(bail)
    }
  }
  scene.add(bails)
  const ball = new Mesh(
    new SphereGeometry(0.155, 24, 16),
    new MeshStandardMaterial({ color: '#ff2424', roughness: 0.24 }),
  )
  const shadow = new Mesh(
    new CircleGeometry(0.2, 18),
    new MeshBasicMaterial({ transparent: true, opacity: 0.47, color: '#151125' }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(ball, shadow)
  const spot = new Mesh(
    new RingGeometry(0.235, 0.31, 32),
    new MeshBasicMaterial({ color: '#fff7e0' }),
  )
  spot.rotation.x = -Math.PI / 2
  scene.add(spot)
  const material = new MeshBasicMaterial({ color: '#c3ff34' })
  const halo = new MeshBasicMaterial({
    color: '#c3ff34',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  })
  let trail: Mesh<TubeGeometry> | undefined, lightTrail: Mesh<TubeGeometry> | undefined
  let samples: Vector3[] = []
  let current: Ball | undefined,
    progress = 1,
    playing = false,
    visible = false,
    dirty = true,
    last = 0,
    frame = 0
  let view = 0,
    az = 0.84,
    goal = 0.84,
    height = 5.1,
    zoom = 21,
    drag = false,
    start = 0
  const abort = new AbortController(),
    options = { signal: abort.signal }
  const size = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    gl.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    dirty = true
  })
  size.observe(host)
  const observer = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    dirty = true
  })
  observer.observe(host)
  host.addEventListener(
    'pointerdown',
    (e) => {
      drag = true
      start = e.clientX
      host.setPointerCapture(e.pointerId)
    },
    options,
  )
  host.addEventListener(
    'pointermove',
    (e) => {
      if (drag) {
        goal -= (e.clientX - start) * 0.009
        start = e.clientX
        dirty = true
      }
    },
    options,
  )
  host.addEventListener('lostpointercapture', () => (drag = false), options)
  function set(b: Ball, animate: boolean) {
    current = b
    progress = animate ? 0 : 1
    playing = animate
    const pts = Array.from({ length: 101 }, (_, j) => trajectory(b, j / 100))
    const curve = new CatmullRomCurve3(pts)
    samples = curve.getSpacedPoints(120)
    if (trail && lightTrail) {
      scene.remove(trail, lightTrail)
      trail.geometry.dispose()
      lightTrail.geometry.dispose()
    }
    const tint = b.isWicket ? '#ff4564' : b.extraType ? '#50ceff' : '#d0ff3a'
    material.color.set(tint)
    halo.color.set(tint)
    trail = new Mesh(new TubeGeometry(curve, 120, 0.052, 6, false), material)
    lightTrail = new Mesh(new TubeGeometry(curve, 120, 0.136, 6, false), halo)
    scene.add(trail, lightTrail)
    const bounce = trajectory(b, 0.62 * (0.63 + (b.seq % 5) * 0.028))
    spot.position.set(bounce.x, 0.035, bounce.z)
    dirty = true
  }
  function render(t: number) {
    frame = requestAnimationFrame(render)
    if (!visible || !current || !trail || !lightTrail || document.hidden) return
    if (!playing && !dirty) return
    if (t - last < 28) return
    const dt = Math.min(t - last, 65)
    last = t
    if (playing) {
      progress = Math.min(1, progress + dt / 1740)
      playing = progress < 1
    }
    az += (goal - az) * 0.2
    const targetH = [5.1, 2.65, 23][view],
      targetZ = [21, 23, 6][view]
    height += (targetH - height) * 0.15
    zoom += (targetZ - zoom) * 0.15
    dirty = Math.abs(goal - az) + Math.abs(height - targetH) + Math.abs(zoom - targetZ) > 0.002
    const extra = Math.max(1, 1.98 / camera.aspect)
    camera.position.set(zoom * Math.sin(az) * extra, height * extra, zoom * Math.cos(az) * extra)
    camera.lookAt(0, 0.56, 0)
    const p = trajectory(current, progress)
    marker.position.copy(p)
    marker.quaternion.copy(camera.quaternion)
    marker.scale.setScalar(Math.max(0.8, camera.position.distanceTo(p) / 18))
    ball.position.copy(p)
    shadow.position.set(p.x, 0.029, p.z)
    shadow.material.opacity = 0.5 / (1 + p.y)
    spot.visible = progress > 0.46
    // TubeGeometry samples equal arc lengths. The nearest segment keeps the trail at the ball.
    let best = Infinity,
      index = 0
    for (let j = 0; j <= 120; j++) {
      const distance = samples[j].distanceToSquared(p)
      if (distance < best) {
        best = distance
        index = j
      }
    }
    for (const m of [trail, lightTrail]) m.geometry.setDrawRange(0, index * 36)
    const hit = current.wicketType === 'bowled' ? Math.max(0, (progress - 0.62) / 0.38) : 0
    glow.color.set(hit ? '#ff2c2c' : '#cdff42')
    bails.position.y = 1.6 * hit - hit * hit
    bails.position.z = -1.6 * hit
    bails.children.forEach((child, j) => {
      child.rotation.z = (j ? -1 : 1) * hit * 5
      child.position.x = (j ? -1 : 1) * (0.078 + 0.64 * hit)
    })
    gl.render(scene, camera)
  }
  frame = requestAnimationFrame(render)
  return {
    set,
    view(n: number) {
      view = n
      goal = [0.84, 0.08, 1.57][n]
      dirty = true
    },
    dispose() {
      cancelAnimationFrame(frame)
      abort.abort()
      size.disconnect()
      observer.disconnect()
      const resources = new Set<{ dispose: () => void }>([
        grass,
        pitch,
        stands,
        ads,
        material,
        halo,
      ])
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          resources.add(obj.geometry)
          resources.add(obj.material)
        }
      })
      resources.forEach((x) => x.dispose())
      gl.dispose()
      gl.domElement.remove()
    },
  }
}
