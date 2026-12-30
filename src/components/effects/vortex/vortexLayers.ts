import { Color, DoubleSide, LineSegments, Mesh, Points, Scene, ShaderMaterial, Vector2 } from 'three'
import composition from '../../../shaders/vortex/composition.glsl?raw'
import visibility from '../../../shaders/vortex/visibility.glsl?raw'
import motionShader from '../../../shaders/vortex/motion.glsl?raw'
import pointerShader from '../../../shaders/vortex/pointer.glsl?raw'
import surfaceVertex from '../../../shaders/vortex/atmosphere.vert.glsl?raw'
import surfaceFragment from '../../../shaders/vortex/atmosphere.frag.glsl?raw'
import linesVertex from '../../../shaders/vortex/streamlines.vert.glsl?raw'
import linesFragment from '../../../shaders/vortex/streamlines.frag.glsl?raw'
import grainsVertex from '../../../shaders/vortex/particles.vert.glsl?raw'
import grainsFragment from '../../../shaders/vortex/particles.frag.glsl?raw'
import { nodeCapacity } from '../../../scenes/About/aboutConfig'
import { heroConfig } from '../../../scenes/Hero/heroConfig'
import { selectDrawRanges } from './createVortexGeometry'
import type { VortexGeometry } from './geometryTransfer'
import type { createPointerField } from './pointerField'
import { vortexConfig as config, type Quality } from './vortexConfig'

export function createUniforms(pointer: ReturnType<typeof createPointerField>) {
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
    uArrival: { value: 1 },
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

export function createLayers(geometry: VortexGeometry, uniforms: ReturnType<typeof createUniforms>,
  disabled?: Set<string>) {
  const { opacity } = config
  function material(vertexShader: string, fragment: string, alpha: number) {
    return new ShaderMaterial({
      defines: { WAKE_SAMPLES: config.interaction.wakeSamples,
        SHOCK_LIMIT: config.interaction.shockwave.limit, NODE_CAPACITY: nodeCapacity },
      vertexShader: [motionShader, vertexShader === surfaceVertex ? '' : pointerShader + '\n' + visibility,
        vertexShader].join('\n'),
      fragmentShader: [composition, vertexShader === surfaceVertex ? visibility : '', fragment].join('\n'),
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
  layers[0]!.visible = !disabled?.has('glow')
  layers[1]!.visible = !disabled?.has('lines')
  layers[2]!.visible = !disabled?.has('background')
  layers.forEach((layer, index) => {
    layer.renderOrder = index
    // These shader-deformed tunnel buffers fill the screen by construction.
    layer.frustumCulled = false
    scene.add(layer)
  })
  const dustEnabled = !disabled?.has('dust')
  return {
    scene,
    paths: geometry.lines.getAttribute('position').array,
    setGrainCount(count: number) { geometry.grains.setDrawRange(0, count) },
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
      layers[3]!.visible = dustEnabled && section < 0.44
      return layers[3]!.visible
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
