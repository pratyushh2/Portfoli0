import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Points, Scene, ShaderMaterial, Vector3,
} from 'three'
import { seededRandom } from './vortex/tunnel'
import { presets, vortexConfig, type Preset } from './vortex/vortexConfig'
import { ramp } from '../../scenes/journey'
import { contactCount } from '../../scenes/Contact/wave'
import type { ProductBounds, SceneView } from '../../scenes/scene'
import vertexShader from '../../shaders/journey/grains.vert.glsl?raw'
import fragmentShader from '../../shaders/journey/grains.frag.glsl?raw'

export const handoffBudget = {
  high: presets.high.handoff, medium: presets.medium.handoff, low: presets.low.handoff,
}

// Each demonstration is ordinary HTML. The transition only needs a sparse
// outline of the text rows or the selected signal, relative to the article.
// A single scroll uniform carries those cached landmarks with the document.
export function productAnchors(box: ProductBounds, signal: boolean) {
  const points = new Float32Array(3 * 384)
  const random = seededRandom(signal ? 910 : 803)
  for (let i = 0; i < points.length; i += 3) {
    const x = random()
    const y = signal
      ? 0.32 + 0.105 * Math.sin(x * 56) + 0.045 * Math.sin(x * 133) + (random() - 0.5) * 0.04
      : 0.18 + 0.049 * Math.floor(random() * 13)
    points[i] = box.x + (0.06 + x * 0.88) * box.width
    points[i + 1] = box.y + y * box.height
    points[i + 2] = 4.25
  }
  return points
}

export function returnHandoffCount(budget: number, t: number) {
  return Math.round(budget * (1 - ramp(t, 0.65, 0.985)))
}

// The direct return shares one preset across the wave, bridge and Hero.
// The worker's indexed, progressively ordered grain buffer stays intact.
export function returnHeroCount(quality: Preset, t: number) {
  return presets[quality].particles - contactCount(quality, t) - returnHandoffCount(handoffBudget[quality], t)
}

// Sample the resting Hero trajectories, in the same normalized coordinate
// system as the chapters. No worker round-trip or GPU readback on return.
export function projectTunnel(view: SceneView, x: number, y: number, paths?: ArrayLike<number>) {
  if (!paths?.length) return new Float32Array([x, y, vortexConfig.tunnel.depth])
  const random = seededRandom(vortexConfig.seed)
  const targets = new Float32Array(3 * handoffBudget[view.quality])
  const steps = vortexConfig.tunnel.sections + 1
  const count = paths.length / (3 * steps)
  for (let i = 0; i < targets.length; i += 3) {
    const strand = Math.floor(random() * count)
    const step = Math.floor((0.31 + 0.63 * random()) * steps)
    const pos = 3 * (strand * steps + step)
    const depth = -paths[pos + 2]!
    targets[i] = x + paths[pos]! * view.focal / (depth * view.width)
    targets[i + 1] = y - paths[pos + 1]! * view.focal / (depth * view.height)
    targets[i + 2] = depth
  }
  return targets
}

export function createChapterTransition() {
  const scene = new Scene()
  const geometry = new BufferGeometry()
  const budget = handoffBudget.high
  const random = seededRandom(16205)
  const noise = Float32Array.from({ length: budget * 3 }, random)
  const starts = new BufferAttribute(new Float32Array(budget * 3), 3).setUsage(DynamicDrawUsage)
  const ends = new BufferAttribute(new Float32Array(budget * 3), 3).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', starts)
  geometry.setAttribute('aTarget', ends)
  geometry.setAttribute('aSeed', new BufferAttribute(noise, 3))
  const uniforms = {
    uBlend: { value: 0 }, uLens: { value: new Vector3() }, uRatio: { value: 1 },
    uReturn: { value: 0 }, uSourceY: { value: 0 }, uTargetY: { value: 0 },
    uShade: { value: new Color(vortexConfig.colors.deep) },
    uIce: { value: new Color(vortexConfig.colors.ice) },
    uCyan: { value: new Color('#36d9f2') },
  }
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: false,
  })
  const grains = new Points(geometry, material)
  grains.frustumCulled = false
  scene.add(grains)
  let source: Float32Array | undefined
  let target: Float32Array | undefined
  let count: number = budget

  // A scroll event only changes uBlend. Upload endpoints once per new pair,
  // even when the visitor stops or changes direction halfway through a morph.
  function sample(attribute: BufferAttribute, cloud: Float32Array, channel: number) {
    for (let i = 0; i < count; i++) {
      const index = Math.floor(noise[3 * i + channel]! * (cloud.length / 3)) * 3
      attribute.setXYZ(i, cloud[index]!, cloud[index + 1]!, cloud[index + 2]!)
    }
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * 3)
    attribute.needsUpdate = true
  }

  return {
    scene,
    resize(view: SceneView) {
      source = target = undefined
      count = handoffBudget[view.quality]
      geometry.setDrawRange(0, count)
      uniforms.uLens.value.set(view.width, view.height, view.focal)
      uniforms.uRatio.value = view.ratio * (count === budget ? 1 : 1.2)
    },
    update(from: Float32Array, to: Float32Array, t: number, restart: boolean, sourceY = 0, targetY = 0) {
      if (t <= 0.015 || t >= 0.985 || !from.length || !to.length) return false
      if (source !== from) sample(starts, from, 0)
      if (target !== to) sample(ends, to, 1)
      source = from
      target = to
      geometry.setDrawRange(0, restart ? returnHandoffCount(count, t) : count)
      uniforms.uBlend.value = t
      uniforms.uReturn.value = Number(restart)
      uniforms.uSourceY.value = sourceY
      uniforms.uTargetY.value = targetY
      return true
    },
    dispose() {
      scene.clear()
      source = target = undefined
      geometry.dispose()
      material.dispose()
    },
  }
}

