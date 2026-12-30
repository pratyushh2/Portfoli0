import { PerspectiveCamera, Scene, SRGBColorSpace, Vector2, WebGLRenderer } from 'three'
import { createLayers, createUniforms } from './vortexLayers'
import { aboutConfig } from '../../../scenes/About/aboutConfig'
import { createNetworkControls } from '../../../scenes/About/networkControls'
import { createNeuralScene, type NeuralScene } from '../../../scenes/About/neuralScene'
import { createFloatingObjects } from '../../../scenes/Hero/floatingObjects'
import { heroConfig } from '../../../scenes/Hero/heroConfig'
import { ramp, type HeroTimeline } from '../../../scenes/Hero/heroTimeline'
import { createNameParticles } from '../../../scenes/Hero/nameParticles'
import { aboutInteractive, sceneLabel } from '../../../scenes/journey'
import { stackedVisualTop } from '../../../scenes/scene'
import { createChapterRuntime } from '../chapterRuntime'
import { returnHeroCount } from '../chapterTransition'
import { createFlight } from './cameraFlight'
import { createVortexGeometry } from './createVortexGeometry'
import { unpackGeometry, type GeometryPayload } from './geometryTransfer'
import { createMonitor, type Monitor } from './performanceMonitor'
import { createQuality } from './quality'
import { nameAllowance, neuralAssembly, primaryAllowance, renderRatio } from './particleBudget'
import { createPointerField } from './pointerField'
import { startVortexLoop } from './vortexLoop'
import { vortexConfig as config } from './vortexConfig'

export function mountVortex(canvas: HTMLCanvasElement, copy: HTMLElement, timeline: HeroTimeline) {
  if (!canvas.parentElement) return
  if (typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') {
    timeline.fallback()
    return
  }
  // Analytic grain edges and the instanced wire shaders provide their own
  // antialiasing. Avoid a multisampled full-screen transparent framebuffer.
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!context) {
    timeline.fallback()
    return
  }

  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  renderer.autoClear = false
  renderer.outputColorSpace = SRGBColorSpace
  renderer.setClearColor(0xe5eff7, 0)
  const search = new URLSearchParams(window.location.search)
  const monitor = import.meta.env.DEV && search.get('debug') === '1' ? createMonitor(renderer) : undefined
  const disabled = monitor && new Set(search.get('disable')?.split(','))
  return connectVortex(renderer, copy, timeline, search.get('quality'), monitor, disabled)
}

// The coordinator owns the supplied renderer until teardown. An unrecoverable
// shader or draw failure releases the same resources as a normal unmount.
export function connectVortex(renderer: WebGLRenderer, copy: HTMLElement, timeline: HeroTimeline,
  requested: string | null, monitor?: Monitor, disabled?: Set<string>) {
  const canvas = renderer.domElement
  const hero = canvas.parentElement!
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const constrained = (memory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4
  const quality = createQuality(requested, constrained, window.innerWidth < 768)
  const { fov, near, far, position } = config.camera
  const camera = new PerspectiveCamera(fov, 1, near, far)
  camera.position.set(...position)
  const extras = new Scene()
  let objects: ReturnType<typeof createFloatingObjects> | undefined
  const pointer = createPointerField(hero, (x, y) => objects?.isObject(x, y) ?? false)
  const uniforms = createUniforms(pointer)
  const flight = createFlight(camera, uniforms.uCenter.value)
  let name: ReturnType<typeof createNameParticles> | undefined
  const { exit } = heroConfig
  const aboutCopy = hero.querySelector<HTMLElement>('.about-copy')!
  const controls = createNetworkControls(hero, () => stop.requestFrame())
  const chapters = createChapterRuntime(hero, camera, () => stop.requestFrame(), monitor)
  let network: NeuralScene | undefined
  let pointerActive = false
  let extrasActive = false
  let layers: ReturnType<typeof createLayers> | undefined
  let worker: Worker | undefined
  let prepared: GeometryPayload | undefined
  let useWorker = typeof Worker !== 'undefined'
  let width = 0
  let height = 0
  let focal = 0
  let ratio = 1
  let homeX = 0
  let homeY = 0
  let failed = false
  let disposed = false
  let reading = false
  let portrait = false
  let aboutRight = 0
  let aboutBottom = 0
  const home = new Vector2()

  function prepareExtras() {
    if (!objects && !disabled?.has('objects')) {
      objects = createFloatingObjects(hero, extras, camera)
      objects.resize(uniforms.uHeroSize.value, home, focal, uniforms.uCopyBottom.value)
    }
    if (!name && !disabled?.has('name')) {
      name = createNameParticles(hero, extras, uniforms.uPointer.value, uniforms.uCenter.value)
      name.setRatio(ratio)
    }
  }

  function stopWorker() {
    if (!worker) return
    worker.onmessage = worker.onmessageerror = worker.onerror = null
    worker.terminate()
    worker = undefined
  }

  function fallbackGeneration() {
    stopWorker()
    useWorker = false
    stop.requestFrame()
  }

  function prepareLayers() {
    if (worker || layers) return
    if (useWorker && !prepared) {
      try {
        worker = new Worker(new URL('./geometry.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (event: MessageEvent<GeometryPayload>) => {
          prepared = event.data
          stopWorker()
          stop.requestFrame()
        }
        worker.onerror = worker.onmessageerror = fallbackGeneration
        worker.postMessage(quality.capacity)
        return
      } catch {
        stopWorker()
        useWorker = false
      }
    }
    const geometry = prepared ? unpackGeometry(prepared) : createVortexGeometry(quality.capacity)
    prepared = undefined
    layers = createLayers(geometry, uniforms, disabled)
    layers.setQuality(quality.current)
  }

  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    failed = true
    console.warn('Vortex shader unavailable', gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment))
  }

  function setResolution() {
    ratio = renderRatio(quality.current, width, height, window.devicePixelRatio)
    layers?.setQuality(quality.current)
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)
        || renderer.getPixelRatio() !== ratio) renderer.setDrawingBufferSize(width, height, ratio)
    renderer.getDrawingBufferSize(uniforms.uResolution.value)
    uniforms.uFocalLength.value = focal * ratio
    uniforms.uPointScale.value = ratio * Math.min(1.4, Math.max(0.64, focal / 940))
    name?.setRatio(ratio)
    network?.setRatio(ratio, quality.label)
    const mobile = width <= height || width <= 480
    chapters.resize({
      width, height, focal, ratio, mobile, quality: quality.label,
      visualTop: mobile ? stackedVisualTop(height) : 0.13,
      visualBottom: mobile ? 0.90 : 0.89, products: timeline.products,
    }, homeX, homeY)
  }

  function resize() {
    timeline.resize()
    const rect = canvas.getBoundingClientRect()
    const { top, left } = rect
    width = rect.width
    height = rect.height
    if (!width || !height) return false
    pointer.measure(rect)
    controls.measure(rect)

    portrait = width <= height || width <= 480
    const bottom = portrait ? (copy.getBoundingClientRect().bottom - top) / height : -1
    const center = portrait ? config.portraitCenter : config.center
    const y = portrait ? Math.min(0.86, Math.max(center.y, bottom + 0.095)) : center.y
    homeX = center.x
    homeY = y
    home.set(homeX, homeY)

    // Shift the frustum, leaving the camera looking down the actual tunnel.
    camera.zoom = portrait
      ? Math.min(0.65, Math.max(0.42, width / height * 0.94))
      : Math.max(width / height * 0.47, Math.min(1, width / height * 0.74))
    focal = height * camera.zoom / (2 * Math.tan(fov * Math.PI / 360))
    setResolution()
    flight.resize(width, height, center.x, y, focal)
    uniforms.uCenter.value.set(center.x, y)
    uniforms.uCopyBottom.value = bottom
    name?.resize()
    objects?.resize(uniforms.uHeroSize.value, home, focal, bottom)
    const bounds = aboutCopy.getBoundingClientRect()
    aboutRight = (bounds.right - left) / width
    aboutBottom = (bounds.bottom - top) / height
    if (network && network.graph.mobile !== portrait) {
      controls.setScene()
      network.dispose()
      network = undefined
    }
    network?.resize(width, height, focal, ratio, aboutRight, aboutBottom)
    return true
  }

  function prepareNetwork() {
    network = createNeuralScene(portrait, camera, uniforms.uTargets.value)
    network.setRatio(ratio, quality.label)
    network.resize(width, height, focal, ratio, aboutRight, aboutBottom)
    uniforms.uNodeCount.value = network.graph.nodes.length
  }

  // The assembled network stays stationary during the scroll-only text
  // reveal. Scroll, resize and input can wake the loop without polling.
  function needsAnimation() {
    if (timeline.returning) return true
    if (timeline.state.skills.enter > 0.7) return chapters.needsAnimation(timeline.state)
    const p = timeline.aboutProgress
    return p < aboutConfig.scroll.assembly || aboutInteractive(timeline.state)
  }

  function draw(elapsed: number, needsResize: boolean, delta: number, interval: number) {
    if (disposed) return false
    try {
      if (needsResize && !resize()) return false
      timeline.advanceReturn(delta)
      const { state, returning, reduced } = timeline
      const { hero: progress, about, skills, returnProgress } = state
      const assembly = neuralAssembly(progress, about)
      const settle = ramp(assembly, 0, 1)
      const intro = returning ? heroConfig.entrance.objects[1] * ramp(returnProgress, 0.36, 0.96) : timeline.introTime
      // On a direct About visit, wait until reverse scroll approaches the
      // handoff. Geometry survives subsequent scene and quality changes.
      if (!layers && (about < aboutConfig.scroll.action[1]
          || (!reduced && state.active === 'contact' && useWorker && !prepared))) prepareLayers()
      if (!network && progress >= exit.wipeEnd && skills.enter < 0.99) prepareNetwork()
      if (quality.observe(interval, !returning && progress === 0 && !!layers,
        !reduced && !needsResize && needsAnimation())) setResolution()
      chapters.prepare(state, network, reduced, returning)
      const aboutVisible = network && assembly > 0 && skills.enter < 0.99
      controls.setScene(aboutInteractive(state) ? network : undefined)
      if (pointerActive && (progress > exit.dissolve || returning || reduced)) pointer.reset()
      pointerActive = progress <= exit.dissolve && !returning && !reduced
      if (pointerActive) pointer.update(elapsed, delta)
      const htmlOnly = !returning && state.projects.enter === 1 && state.education.enter === 0
      if (htmlOnly && reading && !needsResize) return true
      reading = htmlOnly
      monitor?.begin()
      flight.update(progress, settle)
      if (network && aboutVisible) {
        const position = assembly < 1 ? assembly * aboutConfig.scroll.assembly : about
        const selected = network.update(position, delta, reduced, controls.pointer,
          controls.inside, controls.focused, skills.enter)
        controls.highlight(selected)
      }
      let glyphs = 0
      if (progress < exit.flight && (!returning || returnProgress > 0.24)) prepareExtras()
      if (progress < exit.flight || extrasActive) {
        objects?.update(elapsed, delta, intro, progress, uniforms.uPointer.value, pointer.target, pointer.inside)
        glyphs = name?.update(elapsed, progress, pointerActive && intro >= heroConfig.entrance.second[1],
          reduced || returning ? 0 : nameAllowance(quality.current, progress, portrait)) ?? 0
      }
      extrasActive = progress < exit.flight
      renderer.clear()
      const arrival = returning ? ramp(returnProgress, 0.24, 0.84) : 1
      if (assembly < 1 && layers && arrival > 0) {
        uniforms.uArrival.value = arrival
        const foreground = layers.flightTravel(flight.section)
        layers.setGrainCount(returning ? returnHeroCount(quality.label, returnProgress)
          : primaryAllowance(quality.current, glyphs, network && aboutVisible ? network.pointCount : 0, foreground))
        uniforms.uSection.value = flight.section
        uniforms.uTime.value = elapsed
        uniforms.uFlight.value = ramp(progress, exit.flight, exit.light)
        uniforms.uLight.value = ramp(progress, exit.light, 1)
        uniforms.uAssembly.value = assembly
        // Reversible phase offset, independent of time spent in either scene.
        uniforms.uTravelTime.value = elapsed + exit.flowBoost *
          (0.3 * ramp(progress, 0, exit.dissolve) + 1.8 * ramp(progress, exit.dissolve, 1))
          + aboutConfig.transition.acceleration * assembly ** 2
        renderer.render(layers.scene, camera)
        monitor?.mark('vortex', foreground ? quality.current.foreground : 0)
      }
      if ((extrasActive && arrival > 0) || (aboutVisible && assembly > 0.35)) {
        if (assembly < 1) renderer.clearDepth()
        renderer.render(extrasActive ? extras : network!.scene, camera)
        monitor?.mark(extrasActive ? 'name' : 'neural')
      }
      if (!htmlOnly && (skills.enter > 0.7 || returning)) {
        // The closing wave and Hero share one projection. During the direct
        // return, restore the centered projection for the fading wave pass.
        if (returning) flight.update(1, 1)
        chapters.render(renderer, state, elapsed, delta, reduced, returning, layers?.paths)
      }
      monitor?.end(interval, quality.label, sceneLabel(state, returning), reduced || !needsAnimation())
      if (!failed) {
        if (needsResize) canvas.style.visibility = 'visible'
        return true
      }
    } catch (error) {
      console.warn('Vortex rendering unavailable', error)
    }
    canvas.style.visibility = 'hidden'
    dispose()
    timeline.fallback()
    return false
  }

  timeline.attach()
  const stop = startVortexLoop(canvas, copy, draw, () => {
    pointer.reset()
    quality.reset()
    controls.setScene()
    chapters.pause()
  }, timeline.scroll, needsAnimation, available => {
    if (available) timeline.attach()
    else timeline.fallback()
  })
  function dispose() {
    if (disposed) return
    disposed = true
    stop()
    stopWorker()
    prepared = undefined
    monitor?.dispose()
    chapters.dispose()
    controls.dispose()
    network?.dispose()
    pointer.dispose()
    objects?.dispose()
    name?.dispose()
    layers?.dispose()
    renderer.dispose()
  }
  return dispose
}
