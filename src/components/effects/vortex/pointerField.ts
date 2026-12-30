import { MathUtils, Vector2, Vector3, Vector4 } from 'three'
import { vortexConfig } from './vortexConfig'
import { createGestures } from './vortexGestures'

const settings = vortexConfig.interaction
const limit = settings.wakeSamples

export function createPointerField(hero: HTMLElement, isObject = (_x: number, _y: number) => false) {
  const size = new Vector2()
  const target = new Vector2()
  const gestures = createGestures(hero, target, isObject)
  const pointer = new Vector4(0, 0, 0, 0) // normalized XY, influence, rest swirl
  const velocity = new Vector2()
  const direction = new Vector2()
  const samples = Array.from({ length: limit + 1 }, () => new Vector3())
  const segments = new Float32Array(limit * 4)
  const weights = new Float32Array(limit * 2)
  const bounds = new Vector4()
  const uniforms = {
    ...gestures.uniforms,
    uHeroSize: { value: size },
    uPointer: { value: pointer },
    uPointerVelocity: { value: direction },
    uWakeCount: { value: 0 },
    uWakeBounds: { value: bounds },
    uWakeSegments: { value: segments },
    uWakeWeights: { value: weights },
    uRadius: { value: settings.radius },
    uRepulsion: { value: settings.repulsionStrength },
    uVelocityInfluence: { value: settings.velocityInfluence },
    uWakeStrength: { value: settings.wakeStrength },
    uIdleSwirl: { value: settings.swirlStrength },
    uLayerResponse: { value: new Vector3(
      settings.backgroundMultiplier, settings.foregroundMultiplier, settings.streamlineMultiplier,
    ) },
  }

  let left = 0
  let top = 0
  let activeId: number | undefined
  let enabled = false
  let moved = false
  let gain = 1
  let lastMove = 0
  let count = 0

  function measure(rect = hero.getBoundingClientRect()) {
    if (left === rect.left && top === rect.top && size.x === rect.width && size.y === rect.height) return
    left = rect.left
    top = rect.top
    size.set(rect.width, rect.height)
    count = 0
    uniforms.uWakeCount.value = 0
  }

  function release() {
    if (activeId === undefined) return
    gestures.cancel()
    activeId = undefined
  }

  function reset() {
    if (enabled) {
      for (const type of events) hero.removeEventListener(type, track)
      for (const type of exits) hero.removeEventListener(type, end)
      window.removeEventListener('blur', release)
      window.removeEventListener('scroll', release)
      enabled = false
    }
    release()
    gestures.reset()
    moved = false
    pointer.set(0, 0, 0, 0)
    velocity.set(0, 0)
    direction.set(0, 0)
    count = uniforms.uWakeCount.value = 0
  }

  function track(event: PointerEvent) {
    if (!enabled || !event.isPrimary) return
    const entering = event.pointerId !== activeId
    if (entering) measure()
    if (!size.x || !size.y) return
    const x = (event.clientX - left) / size.x
    const y = 1 - (event.clientY - top) / size.y
    if (x < 0 || x > 1 || y < 0 || y > 1) return release()
    if (entering) {
      activeId = event.pointerId
      gain = event.pointerType === 'touch' ? settings.touchMultiplier : 1
      // Resume a nearby hover during recovery, but never join distant contacts.
      const distance = Math.hypot((x - pointer.x) * size.x, (y - pointer.y) * size.y)
      if (!pointer.z || distance > settings.radius || event.pointerType === 'touch') {
        pointer.set(x, y, 0, 0)
        velocity.set(0, 0)
        count = 0
      }
    }
    if (entering || x !== target.x || y !== target.y) moved = true
    target.set(x, y)
    gestures.track(event)
  }

  function end(event: PointerEvent) {
    if (!enabled) return
    gestures.end(event)
    if (event.type === 'pointerup' && event.pointerType === 'mouse') return
    if (event.pointerId === activeId) release()
  }

  // Slot zero is the live head. Freeze one sample per interval, independent of
  // pointer event frequency. Segments bridge rapid sweeps between samples.
  function updateWake(time: number) {
    if (activeId !== undefined) {
      const head = samples[0]!.set(pointer.x * size.x, pointer.y * size.y, time)
      if (!count || time - samples[1]!.z >= settings.wakeDuration / limit) {
        count = Math.min(count + 1, limit)
        for (let i = count; i > 1; i--) samples[i]!.copy(samples[i - 1]!)
        samples[1]!.copy(head)
      }
    }

    let used = 0
    bounds.set(size.x, size.y, 0, 0)
    for (let i = 0; i < count; i++) {
      const a = samples[i + 1]!
      const b = samples[i]!
      const age = time - b.z
      if (age >= settings.wakeDuration) break
      const dx = b.x - a.x
      const dy = b.y - a.y
      const lengthSq = dx * dx + dy * dy
      if (lengthSq < 0.25 || b.z <= a.z) continue
      const distance = Math.sqrt(lengthSq)
      const speed = Math.min(1, distance / ((b.z - a.z) * settings.fullSpeed))
      const fade = 1 - MathUtils.smoothstep(age, 0, settings.wakeDuration)
      segments[4 * used] = a.x
      segments[4 * used + 1] = a.y
      segments[4 * used + 2] = dx
      segments[4 * used + 3] = dy
      weights[2 * used] = 1 / lengthSq
      weights[2 * used + 1] = gain * speed * fade / Math.max(distance, settings.radius)
      bounds.x = Math.min(bounds.x, a.x, b.x)
      bounds.y = Math.min(bounds.y, a.y, b.y)
      bounds.z = Math.max(bounds.z, a.x, b.x)
      bounds.w = Math.max(bounds.w, a.y, b.y)
      used++
    }
    uniforms.uWakeCount.value = used
  }

  function update(time: number, dt: number) {
    if (!settings.enabled || dt <= 0) return
    if (!enabled) {
      enabled = true
      for (const type of events) hero.addEventListener(type, track, { passive: true })
      for (const type of exits) hero.addEventListener(type, end, { passive: true })
      window.addEventListener('blur', release)
      window.addEventListener('scroll', release, { passive: true })
    }
    gestures.update(time, dt)
    const inside = activeId !== undefined
    if (!inside && !pointer.z && !count) return
    if (moved) lastMove = time
    moved = false
    const follow = 1 - Math.exp(-settings.pointerSmoothing * dt)
    const dx = inside ? (target.x - pointer.x) * follow : 0
    const dy = inside ? (target.y - pointer.y) * follow : 0
    pointer.x += dx
    pointer.y += dy
    velocity.x += (dx * size.x / dt - velocity.x) * follow
    velocity.y += (dy * size.y / dt - velocity.y) * follow
    direction.copy(velocity).divideScalar(Math.max(settings.fullSpeed, velocity.length()))

    const idle = inside && time - lastMove >= settings.idleDelay
    pointer.w = MathUtils.damp(pointer.w, idle ? 1 : 0, idle ? 4 : 10, dt)
    pointer.z = MathUtils.damp(pointer.z, inside ? gain : 0, inside ? 17 : settings.recoverySpeed, dt)
    if (!inside && pointer.z < 0.005 && time - lastMove > settings.wakeDuration) {
      pointer.z = pointer.w = 0
      count = uniforms.uWakeCount.value = 0
      return
    }
    if (idle && time - lastMove > settings.wakeDuration + 0.22) {
      count = uniforms.uWakeCount.value = 0
    } else updateWake(time)
  }

  const events = ['pointerenter', 'pointermove', 'pointerdown'] as const
  const exits = ['pointerleave', 'pointerup', 'pointercancel'] as const

  return {
    uniforms, measure, update, reset, target,
    get inside() { return activeId !== undefined },
    dispose: reset,
  }
}
