import type { WebGLRenderer } from 'three'
import type { Preset } from './vortexConfig'

export function createMonitor(renderer: WebGLRenderer) {
  const panel = document.createElement('pre')
  panel.setAttribute('aria-hidden', 'true')
  panel.style.cssText = 'position:fixed;right:1rem;bottom:4rem;z-index:1000;pointer-events:none;' +
    'background:#101419e6;color:#edf8ff;padding:10px 14px;font:12px/1.55 monospace'
  document.body.append(panel)
  let seconds = 0
  let frames = 0
  let lastScene = ''
  // Three normally resets its counters on each render pass. Accumulate all
  // visible passes so name fragments and the handoff are counted too.
  renderer.info.autoReset = false

  return {
    begin() { renderer.info.reset() },
    end(delta: number, quality: Preset, scene: string, reduced: boolean) {
      if (delta > 0) {
        seconds += delta
        frames++
      } else seconds = frames = 0
      if (seconds < 0.5 && scene === lastScene && !reduced) return
      const { render, memory } = renderer.info
      const { width, height } = renderer.domElement
      const rate = frames ? (frames / seconds).toFixed(1) + ' FPS   ' +
        (seconds * 1000 / frames).toFixed(1) + ' ms avg' : reduced ? 'On demand' : 'Sampling…'
      panel.textContent = [
        rate, scene + '   ' + quality,
        render.calls + ' calls   ' + render.points + ' particles',
        width + ' × ' + height + ' px',
        memory.geometries + ' geometries   ' + memory.textures + ' textures',
      ].join('\n')
      lastScene = scene
      seconds = frames = 0
    },
    dispose() {
      panel.remove()
      renderer.info.autoReset = true
    },
  }
}

