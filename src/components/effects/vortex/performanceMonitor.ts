import type { WebGLRenderer } from 'three'
import type { Preset } from './vortexConfig'

const labels = ['vortex', 'dust', 'name', 'neural', 'skills', 'education', 'contact', 'handoff'] as const
type Label = typeof labels[number]

export function createMonitor(renderer: WebGLRenderer) {
  const panel = document.createElement('pre')
  panel.setAttribute('aria-hidden', 'true')
  panel.style.cssText = 'position:fixed;right:1rem;bottom:4rem;z-index:1000;pointer-events:none;' +
    'background:#101419e6;color:#edf8ff;padding:10px 14px;font:11px/1.55 monospace;max-width:94vw;white-space:pre-wrap'
  document.body.append(panel)
  let lastScene = ''
  let lastStatus = ''
  let lastPaint = -Infinity
  let index = 0
  let length = 0
  let accounted = 0
  const frames = new Float32Array(120)
  const sorted = new Float32Array(frames.length)
  const totals = new Uint32Array(labels.length)
  const autoReset = renderer.info.autoReset
  // Three normally resets its counters per pass. Track actual submitted
  // points across all passes, including overlapping transitions.
  renderer.info.autoReset = false

  return {
    begin() {
      renderer.info.reset()
      totals.fill(0)
      accounted = 0
    },
    mark(label: Label, dust = 0) {
      const submitted = renderer.info.render.points
      totals[labels.indexOf(label)] = Math.max(0, submitted - accounted - dust)
      if (dust) totals[1] = dust
      accounted = submitted
    },
    end(delta: number, quality: Preset, scene: string, demand: boolean) {
      const status = scene === 'Projects' && !renderer.info.render.calls
        ? 'HTML · WebGL idle' : demand ? 'On demand' : 'Animating'
      if (delta > 0 && !demand) {
        frames[index] = delta * 1000
        length = Math.min(length + 1, frames.length)
        index = (index + 1) % frames.length
      } else index = length = 0
      const now = performance.now()
      if (now - lastPaint < 450 && scene === lastScene && status === lastStatus) return
      lastPaint = now
      lastScene = scene
      lastStatus = status
      const { render, memory } = renderer.info
      const { width, height } = renderer.domElement
      let total = 0
      let slow = 0
      for (let i = 0; i < length; i++) {
        total += frames[i]!
        if (frames[i]! > 25) slow++
      }
      const text = [scene + '   ' + quality + '   ' + status]
      if (length) {
        sorted.set(frames)
        sorted.subarray(0, length).sort()
        const p95 = sorted[Math.ceil(length * 0.95) - 1]!
        text.push((1000 * length / total).toFixed(1) + ' FPS   ' + (total / length).toFixed(1) + ' ms avg',
          p95.toFixed(1) + ' ms p95   ' + slow + '/' + length + ' over 25 ms')
      }
      text.push(render.calls + ' calls   ' + render.points + ' particles')
      const counts = []
      for (let i = 0; i < labels.length; i++) if (totals[i]) counts.push(labels[i] + ' ' + totals[i])
      if (counts.length) text.push(counts.join(' · '))
      text.push(width + ' × ' + height + ' px   DPR ' + (renderer.getPixelRatio?.() ?? 1).toFixed(2),
        memory.geometries + ' geometries   ' + memory.textures + ' textures')
      panel.textContent = text.join('\n')
    },
    dispose() {
      panel.remove()
      renderer.info.autoReset = autoReset
    },
  }
}

export type Monitor = ReturnType<typeof createMonitor>
