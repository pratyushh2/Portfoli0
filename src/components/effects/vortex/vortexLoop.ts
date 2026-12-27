import { vortexConfig } from './vortexConfig'

export function startVortexLoop(
  canvas: HTMLCanvasElement,
  copy: HTMLElement,
  draw: (elapsedSeconds: number, needsResize: boolean, deltaSeconds: number, interval: number) => boolean,
  resetInteraction: () => void,
  updateScroll?: () => void,
  needsAnimation?: () => boolean,
) {
  const motion = vortexConfig.motion
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let inView = false
  let lost = false
  let disposed = false
  let dirty = true
  let scrolled = true
  let frame: number | undefined
  let last: number | undefined
  let elapsed = 0

  function active() {
    return !disposed && inView && !document.hidden && !lost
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
      pause()
      return
    }
    // A resize can put a previously static stage into an animated scene.
    const resumed = dirty && !animate && !reduced.matches && motion.flowSpeed > 0 && needsAnimation?.()
    dirty = false
    if (animate || resumed) schedule()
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
    schedule()
  }

  function contextLost() {
    lost = true
    canvas.style.visibility = 'hidden'
    pause()
  }

  function contextRestored() {
    lost = false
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
  return Object.assign(stop, { requestFrame: schedule })
}
