import {
  Color, DoubleSide, LineSegments, Mesh, PerspectiveCamera, Points, Scene,
  ShaderMaterial, Vector2, WebGLRenderer,
} from 'three'
import composition from '../../../shaders/vortex/composition.glsl?raw'
import motionShader from '../../../shaders/vortex/motion.glsl?raw'
import pointerShader from '../../../shaders/vortex/pointer.glsl?raw'
import surfaceVertex from '../../../shaders/vortex/atmosphere.vert.glsl?raw'
import surfaceFragment from '../../../shaders/vortex/atmosphere.frag.glsl?raw'
import linesVertex from '../../../shaders/vortex/streamlines.vert.glsl?raw'
import linesFragment from '../../../shaders/vortex/streamlines.frag.glsl?raw'
import grainsVertex from '../../../shaders/vortex/particles.vert.glsl?raw'
import grainsFragment from '../../../shaders/vortex/particles.frag.glsl?raw'
import { aboutConfig, nodeCapacity } from '../../../scenes/About/aboutConfig'
import { createNetworkControls } from '../../../scenes/About/networkControls'
import { createNeuralScene, type NeuralScene } from '../../../scenes/About/neuralScene'
import { createFloatingObjects } from '../../../scenes/Hero/floatingObjects'
import { heroConfig } from '../../../scenes/Hero/heroConfig'
import { ramp, type HeroTimeline } from '../../../scenes/Hero/heroTimeline'
import { createNameParticles } from '../../../scenes/Hero/nameParticles'
import { createFlight } from './cameraFlight'
import { createVortexGeometry, selectDrawRanges } from './createVortexGeometry'
import { unpackGeometry, type GeometryPayload, type VortexGeometry } from './geometryTransfer'
import { createMonitor } from './performanceMonitor'
import { createQuality } from './quality'
import { createPointerField } from './pointerField'
import { startVortexLoop } from './vortexLoop'
import { vortexConfig as config, type Quality } from './vortexConfig'

function createUniforms(pointer: ReturnType<typeof createPointerField>) {
  const { colors, leftFalloff, motion } = config
  return {
    ...pointer.uniforms,
    uCenter: { value: new Vector2() },
    uResolution: { value: new Vector2() },
    uFocalLength: { value: 1 },
    uCopyBottom: { value: -1 },
    uPointScale: { value: 1 },
    uGrainScale: { value: 1 },
    uMaxDiameter: { value: config.size.max },
    uFalloff: { value: new Vector2(leftFalloff.start, leftFalloff.end) },
    uOpening: { value: new Color(colors.opening) },
    uIce: { value: new Color(colors.ice) },
    uSilver: { value: new Color(colors.silver) },
    uMidtone: { value: new Color(colors.midtone) },
    uDeep: { value: new Color(colors.deep) },
    uGraphite: { value: new Color(colors.graphite) },
    uTime: { value: 0 },
    uTravelTime: { value: 0 },
    uFlight: { value: 0 },
    uSection: { value: 0 },
    uLight: { value: 0 },
    uAssembly: { value: 0 },
    uTargets: { value: new Float32Array(nodeCapacity * 3) },
    uNodeCount: { value: 1 },
    uStreak: { value: heroConfig.exit.streak },
    uFlowSpeed: { value: motion.flowSpeed },
    uDepthSpeed: { value: motion.depthSpeed },
    uStrandSpeed: { value: motion.strandSpeed },
    uSwirlStrength: { value: motion.swirlStrength },
    uTurbulence: { value: motion.turbulence },
    uWaveAmplitude: { value: motion.waveAmplitude },
    uWaveSpeed: { value: motion.waveSpeed },
    uParticleBrightness: { value: motion.particleBrightness },
  }
}

function createLayers(geometry: VortexGeometry, uniforms: ReturnType<typeof createUniforms>) {
  const { opacity } = config
  function material(vertexShader: string, fragment: string, alpha: number) {
    return new ShaderMaterial({
      defines: { WAKE_SAMPLES: config.interaction.wakeSamples,
        SHOCK_LIMIT: config.interaction.shockwave.limit, NODE_CAPACITY: nodeCapacity },
      vertexShader: [motionShader, vertexShader === surfaceVertex ? '' : pointerShader, vertexShader].join('\n'),
      fragmentShader: composition + '\n' + fragment,
      uniforms: { ...uniforms, uPaths: { value: geometry.paths }, uOpacity: { value: alpha } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })
  }

  const surface = material(surfaceVertex, surfaceFragment, opacity.surface)
  surface.side = DoubleSide
  surface.forceSinglePass = true
  surface.depthTest = surface.depthWrite = true
  const layers = [
    new Mesh(geometry.surface, surface),
    new LineSegments(geometry.lines, material(linesVertex, linesFragment, opacity.strands)),
    new Points(geometry.grains, material(grainsVertex, grainsFragment, opacity.grain)),
    new Points(geometry.foreground, material(grainsVertex, grainsFragment, opacity.foreground)),
  ]
  const scene = new Scene()
  layers.forEach((layer, index) => {
    layer.renderOrder = index
    // These shader-deformed tunnel buffers fill the screen by construction.
    layer.frustumCulled = false
    scene.add(layer)
  })
  return {
    scene,
    setQuality(next: Quality) {
      selectDrawRanges(geometry, next)
      uniforms.uGrainScale.value = next.size
      layers[1]!.material.uniforms.uOpacity!.value = opacity.strands * next.lineGain
      layers[2]!.material.uniforms.uOpacity!.value = opacity.grain * next.opacity
      layers[3]!.material.uniforms.uOpacity!.value = opacity.foreground * next.opacity
    },
    flightTravel(section: number) {
      // All foreground paths end before t=0.35. The camera has passed even
      // the deepest scatter by t=0.44, including the close flybys.
      layers[3]!.visible = section < 0.44
    },
    dispose() {
      geometry.paths.dispose()
      for (const layer of layers) {
        layer.material.dispose()
        layer.geometry.dispose()
      }
      scene.clear()
    },
  }
}

export function mountVortex(canvas: HTMLCanvasElement, copy: HTMLElement, timeline: HeroTimeline) {
  const hero = canvas.parentElement
  if (!hero) return
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const constrained = (memory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4
  const search = new URLSearchParams(window.location.search)
  const quality = createQuality(search.get('quality'), constrained, window.innerWidth < 768)
  const context = canvas.getContext('webgl2', { alpha: true, antialias: !constrained && quality.label === 'high' })
  if (!context) {
    timeline.fallback()
    return
  }

  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  renderer.autoClear = false
  const monitor = import.meta.env.DEV && search.get('debug') === '1' ? createMonitor(renderer) : undefined
  const { fov, near, far, position } = config.camera
  const camera = new PerspectiveCamera(fov, 1, near, far)
  camera.position.set(...position)
  const extras = new Scene()
  const objects = createFloatingObjects(hero, extras, camera)
  const pointer = createPointerField(hero, objects.isObject)
  const uniforms = createUniforms(pointer)
  const flight = createFlight(camera, uniforms.uCenter.value)
  const name = createNameParticles(hero, extras, uniforms.uPointer.value, uniforms.uCenter.value)
  const { exit } = heroConfig
  const aboutCopy = hero.querySelector<HTMLElement>('.about-copy')!
  const controls = createNetworkControls(hero, () => stop.requestFrame())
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
  let failed = false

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
    layers = createLayers(geometry, uniforms)
    layers.setQuality(quality.current)
  }

  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    failed = true
    console.warn('Vortex shader unavailable', gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment))
  }

  function setResolution() {
    ratio = Math.min(window.devicePixelRatio, quality.current.pixelRatio)
    layers?.setQuality(quality.current)
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)
        || renderer.getPixelRatio() !== ratio) renderer.setDrawingBufferSize(width, height, ratio)
    renderer.getDrawingBufferSize(uniforms.uResolution.value)
    uniforms.uFocalLength.value = focal * ratio
    uniforms.uPointScale.value = ratio * Math.min(1.4, Math.max(0.64, focal / 940))
    name.setRatio(ratio)
    network?.setRatio(ratio)
  }

  function resize() {
    timeline.resize()
    const rect = canvas.getBoundingClientRect()
    const { top, left } = rect
    width = rect.width
    height = rect.height
    if (!width || !height) return false
    pointer.measure()
    controls.measure(rect)

    const portrait = width <= height || width <= 480
    const bottom = portrait ? (copy.getBoundingClientRect().bottom - top) / height : -1
    const center = portrait ? config.portraitCenter : config.center
    const y = portrait ? Math.min(0.86, Math.max(center.y, bottom + 0.095)) : center.y

    // Shift the frustum, leaving the camera looking down the actual tunnel.
    camera.zoom = portrait
      ? Math.min(0.65, Math.max(0.42, width / height * 0.94))
      : Math.max(width / height * 0.47, Math.min(1, width / height * 0.74))
    focal = height * camera.zoom / (2 * Math.tan(fov * Math.PI / 360))
    setResolution()
    flight.resize(width, height, center.x, y, focal)
    uniforms.uCenter.value.set(center.x, y)
    uniforms.uCopyBottom.value = bottom
    name.resize()
    objects.resize(uniforms.uHeroSize.value, uniforms.uCenter.value, focal, bottom)
    const bounds = aboutCopy.getBoundingClientRect()
    if (!network || network.graph.mobile !== portrait) {
      controls.setScene()
      network?.dispose()
      network = createNeuralScene(portrait, camera, uniforms.uTargets.value)
      uniforms.uNodeCount.value = network.graph.nodes.length
    }
    network.resize(width, height, focal, ratio, (bounds.right - left) / width, (bounds.bottom - top) / height)
    return true
  }

  // The assembled network stays stationary during the scroll-only text
  // reveal. Scroll, resize and input can wake the loop without polling.
  function needsAnimation() {
    const p = timeline.aboutProgress
    return p < aboutConfig.scroll.assembly || p >= aboutConfig.scroll.action[1]
  }

  function draw(elapsed: number, needsResize: boolean, delta: number, interval: number) {
    if (failed) return false
    try {
      if (needsResize && !resize()) return false
      if (!network) return false
      const progress = timeline.progress
      const about = timeline.aboutProgress
      const assembly = Math.min(1, about / aboutConfig.scroll.assembly)
      const settle = ramp(assembly, 0, 1)
      const intro = timeline.introTime
      // On a direct About visit, wait until reverse scroll approaches the
      // handoff. Geometry survives subsequent scene and quality changes.
      if (!layers && about < aboutConfig.scroll.action[1]) prepareLayers()
      if (quality.observe(interval, progress === 0)) setResolution()
      monitor?.begin()
      flight.update(progress, settle)
      controls.setScene(about >= aboutConfig.scroll.action[1] ? network : undefined)
      if (about > 0) {
        const selected = network.update(about, delta, timeline.reduced, controls.pointer,
          controls.inside, controls.focused)
        controls.highlight(selected)
      }
      if (pointerActive && about > 0) pointer.reset()
      pointerActive = !about
      if (pointerActive) pointer.update(elapsed, delta)
      if (progress < exit.light || extrasActive) {
        objects.update(elapsed, delta, intro, progress, uniforms.uPointer.value, pointer.target, pointer.inside)
        name.update(elapsed, progress, !timeline.reduced && intro >= heroConfig.entrance.second[1])
      }
      extrasActive = progress < exit.light
      renderer.clear()
      if (assembly < 1 && layers) {
        layers.flightTravel(flight.section)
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
      }
      if (extrasActive || assembly > 0.35) {
        if (assembly < 1) renderer.clearDepth()
        renderer.render(extrasActive ? extras : network.scene, camera)
      }
      monitor?.end(interval, quality.label, !about ? 'Hero' : assembly < 1 ? 'Hero → About' : 'About',
        timeline.reduced || !needsAnimation())
      if (failed) timeline.fallback()
      if (needsResize || failed) canvas.style.visibility = failed ? 'hidden' : 'visible'
      return !failed
    } catch (error) {
      failed = true
      canvas.style.visibility = 'hidden'
      timeline.fallback()
      console.warn('Vortex rendering unavailable', error)
      return false
    }
  }

  timeline.attach()
  const stop = startVortexLoop(canvas, copy, draw, () => {
    pointer.reset()
    quality.reset()
    controls.setScene()
  }, timeline.scroll, needsAnimation)
  return () => {
    stop()
    stopWorker()
    prepared = undefined
    monitor?.dispose()
    controls.dispose()
    network?.dispose()
    pointer.dispose()
    objects.dispose()
    name.dispose()
    layers?.dispose()
    renderer.dispose()
  }
}
