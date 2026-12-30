import { heroConfig } from '../../../scenes/Hero/heroConfig'
import { aboutConfig } from '../../../scenes/About/aboutConfig'
import { ramp } from '../../../scenes/journey'
import type { Quality } from './vortexConfig'

const { exit, name } = heroConfig

// A hovered contour can use the spare capacity at rest. A full dissolve
// temporarily borrows samples from the least prominent vortex grains.
export function nameAllowance(q: Quality, progress: number, mobile: boolean) {
  if (progress < exit.dissolve) return q.hover
  if (progress >= exit.flight) return 0
  const limit = Math.min(q.name, mobile ? name.mobileGrains : name.maxGrains)
  const released = q.hover + (limit - q.hover) * ramp(progress, exit.dissolve, exit.wipeEnd - 0.06)
  return Math.round(released * (1 - ramp(progress, exit.wipeEnd + 0.11, exit.flight)))
}

export function primaryAllowance(q: Quality, glyphs: number, feed: number, foreground: boolean) {
  return Math.max(0, Math.min(q.particles, q.total - glyphs - feed - (foreground ? q.foreground : 0)))
}

// DPR alone does not bound fill rate, especially on large external displays.
export function renderRatio(q: Quality, width: number, height: number, dpr: number) {
  return Math.min(dpr || 1, q.pixelRatio, Math.sqrt(q.pixels / Math.max(1, width * height)))
}

export function neuralAssembly(progress: number, about: number) {
  const early = aboutConfig.transition.earlyAssembly
  return early * ramp(progress, exit.light, 1)
    + (1 - early) * ramp(about, 0, aboutConfig.scroll.assembly)
}
