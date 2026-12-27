import { useLayoutEffect, useRef } from 'react'
import { createHeroTimeline } from './heroTimeline'

export function HeroVortex() {
  const ref = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const canvas = ref.current
    const copy = canvas?.parentElement?.querySelector<HTMLElement>('.hero-copy')
    if (!canvas?.parentElement || !copy) return
    const timeline = createHeroTimeline(canvas.parentElement, canvas)

    let cancelled = false
    let dispose: (() => void) | undefined
    // Keep Three out of the initial HTML bundle and skip StrictMode's discarded mount.
    import('../../components/effects/vortex/vortexRenderer')
      .then(({ mountVortex }) => {
        if (!cancelled) dispose = mountVortex(canvas, copy, timeline)
      })
      .catch((error) => {
        if (!cancelled) {
          timeline.fallback()
          console.warn('Using the Hero CSS background', error)
        }
      })

    return () => {
      cancelled = true
      dispose?.()
      timeline.dispose()
    }
  }, [])

  return <canvas className="hero-vortex" ref={ref} aria-hidden="true" />
}
