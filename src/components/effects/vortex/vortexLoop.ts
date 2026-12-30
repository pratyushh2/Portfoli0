import { vortexConfig } from './vortexConfig'

export function startVortexLoop(
  canvas: HTMLCanvasElement,
  copy: HTMLElement,
  draw: (elapsedSeconds: number, needsResize: boolean, deltaSeconds: number, interval: number) => boolean,
  resetInteraction: () => void,
  updateScroll?: () => void,
  needsAnimation?: () => boolean,
  contextChange?: (available: boolean) => void,
) {
  const motion = vortexConfig.motion
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let inView = false
  let lost = false
  let suspended = false
  let disposed = false
  let dirty = true
  let scrolled = true
  let frame: number | undefined
  let last: number | undefined
  let elapsed = 0

  function active() {
    return !disposed && inView && !document.hidden && !lost && !suspended
  }

  function pause() {
    resetInteraction()
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    last = undefined
  }

  function schedule() {
    if (active() && frame === undefined) frame = requestAnimationFrame(tick)
  }

  function tick(now: number) {
    frame = undefined
    if (!active()) return
    if (scrolled && !dirty) updateScroll?.()
    scrolled = false

    // Only accumulate visible time. Bound the jump after a stalled frame.
    const animate = !reduced.matches && motion.flowSpeed > 0 && (needsAnimation?.() ?? true)
    const interval = animate && last !== undefined ? (now - last) / 1000 : 0
    const delta = Math.min(interval, motion.maxDeltaSeconds)
    elapsed += delta
    last = animate ? now : undefined
    if (!draw(elapsed, dirty, delta, interval)) {
      if (!disposed) pause()
      return
    }
    dirty = false
    // Input, scroll and resize can all start a new animation on a static
    // stage. Check after drawing so the first interaction gets a real delta
    // on the very next frame, without polling resting scenes.
    if (!reduced.matches && motion.flowSpeed > 0 && (needsAnimation?.() ?? true)) {
      last = now
      schedule()
    } else last = undefined
  }

  function invalidate() {
    dirty = true
    schedule()
  }

  function scroll() {
    scrolled = true
    schedule()
  }

  function sync() {
    pause()
    scrolled = true
    schedule()
  }

  function setSuspended(value: boolean) {
    if (suspended === value) return
    suspended = value
    sync()
  }

  function contextLost() {
    lost = true
    canvas.style.visibility = 'hidden'
    pause()
    contextChange?.(false)
  }

  function contextRestored() {
    lost = false
    contextChange?.(true)
    invalidate()
  }

  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) inView = entry.isIntersecting
    sync()
  })
  const resize = new ResizeObserver(invalidate)
  visibility.observe(canvas)
  resize.observe(canvas)
  resize.observe(copy)
  const about = canvas.parentElement?.querySelector('.about-copy')
  if (about) resize.observe(about)
  const track = canvas.parentElement?.parentElement
  if (track) for (const element of track.querySelectorAll('[data-project], [data-demo]')) resize.observe(element)
  window.addEventListener('resize', invalidate)
  window.addEventListener('scroll', scroll, { passive: true })
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)

  function stop() {
    disposed = true
    pause()
    visibility.disconnect()
    resize.disconnect()
    window.removeEventListener('resize', invalidate)
    window.removeEventListener('scroll', scroll)
    document.removeEventListener('visibilitychange', sync)
    reduced.removeEventListener('change', sync)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.removeEventListener('webglcontextrestored', contextRestored)
  }
  return Object.assign(stop, { requestFrame: schedule, setSuspended })
}
