import { MathUtils, Vector2, Vector3 } from 'three'
import { vortexConfig } from './vortexConfig'

const { shockwave, drag } = vortexConfig.interaction

export function createGestures(
  hero: HTMLElement, target: Vector2, isObject: (x: number, y: number) => boolean,
) {
  const waves = new Float32Array(shockwave.limit * 4)
  const started = new Float64Array(shockwave.limit)
  const pull = new Vector3()
  const start = new Vector2()
  const uniforms = {
    uWaves: { value: waves },
    uWaveCount: { value: 0 },
    uShock: { value: new Vector3(shockwave.radius, shockwave.displacement, shockwave.width) },
    uPull: { value: pull },
    uGravity: { value: new Vector3(drag.radius, drag.attraction, drag.spiral) },
  }
  let id: number | undefined
  let moved = false
  let dragging = false
  let time = 0

  function cancel() {
    id = undefined
    dragging = false
  }

  function background(event: PointerEvent) {
    const el = event.target as HTMLElement
    return (el === hero || el.matches('.hero-copy, .hero-name')) &&
      !isObject(target.x, target.y)
  }

  function track(event: PointerEvent) {
    if (event.type === 'pointerdown' && event.button === 0) {
      if (!background(event)) return
      start.set(event.clientX, event.clientY)
      id = event.pointerId
      moved = false
    }
    if (event.pointerId !== id || event.type !== 'pointermove') return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) >= drag.threshold) moved = true
    if (moved && event.pointerType === 'mouse') {
      if (!(event.buttons & 1) || window.getSelection()?.isCollapsed === false) return cancel()
      dragging = true
    }
  }

  function end(event: PointerEvent) {
    if (event.pointerId !== id) return
    if (event.type === 'pointerup' && event.button === 0 && !moved &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) < drag.threshold &&
        background(event) && window.getSelection()?.isCollapsed !== false) {
      waves.copyWithin(4, 0, waves.length - 4)
      waves[0] = target.x
      waves[1] = target.y
      waves[2] = 0
      waves[3] = 0
      started.copyWithin(1, 0, started.length - 1)
      started[0] = time
      uniforms.uWaveCount.value = Math.min(shockwave.limit, uniforms.uWaveCount.value + 1)
    }
    cancel()
  }

  function update(elapsed: number, dt: number) {
    time = elapsed
    if (!dragging && !pull.z && !uniforms.uWaveCount.value) return
    for (let i = 0; i < uniforms.uWaveCount.value; i++) {
      const age = (time - started[i]!) / shockwave.seconds
      if (age >= 1) {
        uniforms.uWaveCount.value = i
        break
      }
      waves[i * 4 + 2] = Math.max(0, age)
      waves[i * 4 + 3] = MathUtils.smoothstep(age, 0, 0.08) * (1 - MathUtils.smoothstep(age, 0.18, 1))
    }
    if (dragging) {
      const follow = pull.z === 0 ? 1 : 1 - Math.exp(-drag.inertia * dt)
      pull.x += (target.x - pull.x) * follow
      pull.y += (target.y - pull.y) * follow
    }
    pull.z = MathUtils.damp(pull.z, dragging ? 1 : 0, dragging ? 14 : 8, dt)
    if (pull.z < 0.001) pull.z = 0
  }

  function reset() {
    cancel()
    pull.set(0, 0, 0)
    uniforms.uWaveCount.value = 0
  }

  return { uniforms, track, end, cancel, update, reset }
}
