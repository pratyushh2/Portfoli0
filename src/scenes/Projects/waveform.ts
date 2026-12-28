import {
  BufferAttribute, BufferGeometry, LineSegments, Points, ShaderMaterial, Vector2, Vector3,
  type Scene,
} from 'three'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import type { SceneFrame, SceneView } from '../scene'
import waveVertex from '../../shaders/projects/wave.vert.glsl?raw'
import waveFragment from '../../shaders/projects/wave.frag.glsl?raw'

const budgets = {
  low: { points: 6400, strands: 18 },
  medium: { points: 12400, strands: 32 },
  high: { points: 21600, strands: 54 },
}
const segments = 160

function waveBounds(view: SceneView) {
  const { width, height, mobile, visualTop, visualBottom } = view
  const span = mobile ? 0.9 : 0.515
  const amplitude = Math.min(visualBottom - visualTop, span * width / height)
  return { span, amplitude, x: mobile ? 0.5 : 0.708, y: (visualTop + visualBottom) / 2 }
}

// Particles and fine indexed strands describe the same folded surface.
// Keep the resting positions in normalized screen/depth space so the chapter
// handoff can use the very same buffer, without a GPU readback.
function sampleWave(count: number, view: SceneView, strands: boolean) {
  const { span, amplitude, x, y } = waveBounds(view)
  const random = seededRandom(94821)
  const wave = new Float32Array(count * 3)
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const t = strands ? (i % (segments + 1)) / segments : random()
    const layer = strands ? (Math.floor(i / (segments + 1)) * 0.618034) % 1 * 2 - 1 : random() * 2 - 1
    const seed = random()
    const envelope = Math.sin(t * Math.PI) ** 2
    const spread = strands ? 0 : (random() - 0.5) * (0.014 + 0.138 * seed ** 5)
    const arc = Math.sin(t * 11.4 + 1.7 * layer - 0.07) * (0.064 + 0.178 * envelope)
    const ripple = Math.sin(t * 25.2 + 0.85 * layer) * (0.028 + 0.069 * envelope)
    wave[3 * i] = x + (t - 0.5) * span
    wave[3 * i + 1] = y + amplitude * (arc + ripple + 0.054 * layer + spread)
    wave[3 * i + 2] = 5 + layer + 0.384 * Math.cos(11.4 * t + layer * 1.7) + spread * 4
    seeds[3 * i] = t
    seeds[3 * i + 1] = layer
    seeds[3 * i + 2] = seed
  }
  return { wave, seeds }
}

export const waveCapacity = budgets.high.points

export function createWaveform(scene: Scene) {
  const uniforms = {
    uScreen: { value: new Vector3() },
    uRatio: { value: 1 }, uTime: { value: 0 }, uOpacity: { value: 0 },
    uShift: { value: 0 }, uAmplitude: { value: 1 }, uReduced: { value: false },
    uTouch: { value: new Vector3() }, uPulse: { value: new Vector3(0, 0, 2) },
  }
  function material(line: boolean) {
    return new ShaderMaterial({
      uniforms, defines: line ? { STRAND: 1 } : {}, transparent: true, depthWrite: false,
      vertexShader: waveVertex, fragmentShader: waveFragment,
    })
  }
  const points = new Points(new BufferGeometry(), material(false))
  const lines = new LineSegments(new BufferGeometry(), material(true))
  points.renderOrder = 8
  lines.renderOrder = 7
  points.frustumCulled = lines.frustumCulled = false
  scene.add(lines, points)
  const center = new Vector2()
  const touch = uniforms.uTouch.value
  const pulse = uniforms.uPulse.value
  let clock = 0

  function setQuality(view: SceneView) {
    const budget = budgets[view.quality]
    const { span } = waveBounds(view)
    uniforms.uRatio.value = view.ratio * Math.min(1.25, Math.max(0.85, span * view.width / 760))
    points.geometry.setDrawRange(0, budget.points)
    lines.geometry.setDrawRange(0, budget.strands * segments * 2)
  }

  function resize(view: SceneView, reports: Float32Array) {
    const { x, y, amplitude } = waveBounds(view)
    center.set(x, y)
    uniforms.uScreen.value.set(view.width, view.height, view.focal)
    uniforms.uAmplitude.value = amplitude * view.height
    const samples = sampleWave(waveCapacity, view, false)
    const paths = sampleWave(budgets.high.strands * (segments + 1), view, true)
    points.geometry.dispose()
    points.geometry = new BufferGeometry()
    points.geometry.setAttribute('position', new BufferAttribute(reports, 3))
    points.geometry.setAttribute('aTarget', new BufferAttribute(samples.wave, 3))
    points.geometry.setAttribute('aSeed', new BufferAttribute(samples.seeds, 3))

    const indices = new Uint16Array(budgets.high.strands * segments * 2)
    for (let i = 0; i < indices.length / 2; i++) {
      indices[2 * i] = i + Math.floor(i / segments)
      indices[2 * i + 1] = indices[2 * i]! + 1
    }
    lines.geometry.dispose()
    lines.geometry = new BufferGeometry()
    lines.geometry.setAttribute('position', new BufferAttribute(paths.wave, 3))
    lines.geometry.setAttribute('aTarget', lines.geometry.getAttribute('position'))
    lines.geometry.setAttribute('aSeed', new BufferAttribute(paths.seeds, 3))
    lines.geometry.setIndex(new BufferAttribute(indices, 1))
    setQuality(view)
    return samples.wave
  }

  function update(frame: SceneFrame, shift: number) {
    const { delta, active, pointer, reduced, opacity } = frame
    points.visible = shift > 0
    lines.visible = shift > 0.57
    if (!points.visible) return
    if (!reduced) clock += delta
    uniforms.uTime.value = reduced ? 0 : clock
    uniforms.uReduced.value = reduced
    uniforms.uOpacity.value = opacity
    uniforms.uShift.value = shift
    if (!reduced && active && pointer.inside && pointer.speed > 8) {
      touch.set(pointer.x, pointer.y, Math.min(1, 0.3 + pointer.speed / 860))
    } else touch.z *= Math.exp(-delta * 9.6)
    if (!reduced) pulse.z = Math.min(2, pulse.z + delta)
  }

  return {
    resize, setQuality, update,
    pulse(x = center.x, y = center.y) { pulse.set(x, y, 0) },
    reset() {
      pulse.z = 2
      touch.z = 0
    },
    dispose() {
      points.geometry.dispose()
      points.material.dispose()
      lines.geometry.dispose()
      lines.material.dispose()
    },
  }
}
