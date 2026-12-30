import { BufferAttribute, BufferGeometry, MathUtils, Points, Scene, ShaderMaterial, Vector2, Vector3 } from 'three'
import vertexShader from '../../shaders/contact/wave.vert.glsl?raw'
import fragmentShader from '../../shaders/contact/wave.frag.glsl?raw'
import { screenPoint, type ChapterScene, type SceneContext, type SceneView } from '../scene'
import { contactBudget, contactCount, curveSamples, makeGrains, nearestWave, restingPoint, sampleCurve, waveWidth } from './wave'

export function createContactScene({ requestFrame, root }: SceneContext): ChapterScene {
  const scene = new Scene()
  const { coordinates, finish } = makeGrains()
  const count = contactBudget.high.count
  const positions = new Float32Array(count * 3)
  const geometry = new BufferGeometry()
  const projection = new BufferAttribute(positions, 3)
  geometry.setAttribute('position', projection)
  geometry.setAttribute('aWave', new BufferAttribute(coordinates, 4))
  geometry.setAttribute('aFinish', new BufferAttribute(finish, 4))
  const uniforms = {
    uCurve: { value: new Float32Array(curveSamples * 2) },
    uViewport: { value: new Vector2() },
    uGrainScale: { value: new Vector2() },
    uVelocity: { value: new Vector2() },
    uPulse: { value: new Vector2(0, 2) },
    uPointer: { value: new Vector3() },
    uFocal: { value: 1 },
    uWidth: { value: 0 },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
    uTravel: { value: 0 },
    uRadius: { value: 100 },
  }
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, defines: { WAVE_SAMPLES: curveSamples },
    transparent: true, depthWrite: false, depthTest: false,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  scene.add(points)
  const pixel = new Vector2()
  const projected = new Vector3()
  const viewport = uniforms.uViewport.value
  const pointer = uniforms.uPointer.value
  const pulse = uniforms.uPulse.value
  const velocity = uniforms.uVelocity.value
  let anchors: Float32Array = new Float32Array()
  let interactive = false
  let layoutTop = 0
  let quality: SceneView['quality'] = 'high'
  let emailOrigin = 0.45

  function signal() {
    if (!interactive) return
    pulse.set(emailOrigin, 0)
    requestFrame()
  }

  root?.addEventListener('emailsignal', signal)

  function deactivate() {
    interactive = false
    pointer.z = 0
    pulse.y = 2
    velocity.set(0, 0)
  }

  return {
    scene,
    get anchors() { return anchors },
    resize(view) {
      quality = view.quality
      const width = waveWidth(view)
      const preset = contactBudget[view.quality]
      uniforms.uWidth.value = width
      uniforms.uFocal.value = view.focal
      uniforms.uRadius.value = MathUtils.clamp(Math.min(view.width, view.height) * 0.135, 48, 126)
      uniforms.uGrainScale.value.set(MathUtils.clamp(Math.sqrt(view.width / 1440), 0.75, 1.22)
        * view.ratio * preset.size, preset.alpha)
      geometry.setDrawRange(0, preset.count)
      if (viewport.x === view.width && viewport.y === view.height && layoutTop === view.visualTop) return
      const curve = sampleCurve(view)
      emailOrigin = nearestWave(curve, view.width * 0.5, view.height * 0.84).travel
      uniforms.uCurve.value = curve
      layoutTop = view.visualTop
      viewport.set(view.width, view.height)

      const visible = new Float32Array(count * 3)
      let cursor = 0
      for (let i = 0; i < count; i++) {
        const offset = i * 4
        const depth = coordinates[offset + 3]!
        restingPoint(pixel, curve, width, coordinates[offset]!, coordinates[offset + 1]!, coordinates[offset + 2]!)
        const x = pixel.x / view.width
        const y = pixel.y / view.height
        screenPoint(projected, x, y, depth, view).toArray(positions, i * 3)
        if (x < 0 || y < 0 || x > 1 || y > 1) continue
        visible[cursor++] = x
        visible[cursor++] = y
        visible[cursor++] = depth
      }
      anchors = visible.subarray(0, cursor)
      projection.needsUpdate = true
    },
    update({ active, reduced, opacity, pointer: input, time, delta, exit }) {
      interactive = active && !reduced
      geometry.setDrawRange(0, contactCount(quality, exit))
      uniforms.uOpacity.value = opacity
      uniforms.uTime.value = reduced ? 0 : time
      uniforms.uTravel.value = reduced ? 0 : time * 0.0175
      if (!interactive) {
        deactivate()
        return
      }
      if (pulse.y < 1.28) pulse.y += delta
      const ease = 1 - Math.exp(-delta * 14)
      if (input.inside) {
        const positionEase = pointer.z < 0.005 ? 1 : ease
        pointer.x += (input.x * viewport.x - pointer.x) * positionEase
        pointer.y += (input.y * viewport.y - pointer.y) * positionEase
      }
      const strength = input.inside ? 0.45 + 0.55 * Math.min(1, input.speed / 950) : 0
      pointer.z += (strength - pointer.z) * ease
      const vx = input.inside ? MathUtils.clamp(input.vx * 0.012, -15, 15) : 0
      const vy = input.inside ? MathUtils.clamp(input.vy * 0.012, -15, 15) : 0
      velocity.x += (vx - velocity.x) * ease
      velocity.y += (vy - velocity.y) * ease
    },
    click(x, y) {
      if (!interactive || !viewport.x || !viewport.y) return
      const location = nearestWave(uniforms.uCurve.value, x * viewport.x, y * viewport.y)
      if (location.distance > Math.max(32, uniforms.uWidth.value * 0.78)) return
      pulse.set(location.travel, 0)
      requestFrame()
    },
    deactivate,
    dispose() {
      root?.removeEventListener('emailsignal', signal)
      scene.clear()
      geometry.dispose()
      material.dispose()
    },
  }
}
