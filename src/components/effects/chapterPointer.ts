import type { ChapterScene, ScenePointer } from '../../scenes/scene'

// One passive listener set for the later WebGL chapters. Clicking a DOM control can
// never also activate the shape behind it. Native touch pans stay with the page.
export function createChapterPointer(stage: HTMLElement, wake: () => void) {
  const pointer: ScenePointer = { x: 0.5, y: 0.5, vx: 0, vy: 0, speed: 0, inside: false }
  let active: ChapterScene | undefined
  let bounds: DOMRect | undefined
  let last = 0

  function clear() {
    const changed = pointer.inside
    pointer.inside = false
    pointer.speed = pointer.vx = pointer.vy = last = 0
    if (active && changed) wake()
  }

  function locate(event: MouseEvent) {
    const box = bounds ??= stage.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    const dt = Math.min(0.2, Math.max(0.005, (event.timeStamp - last) / 1000))
    if (pointer.inside && last) {
      const gain = 1 - Math.exp(-dt * 54)
      pointer.vx += ((x - pointer.x) * box.width / dt - pointer.vx) * gain
      pointer.vy += ((y - pointer.y) * box.height / dt - pointer.vy) * gain
      pointer.speed = Math.hypot(pointer.vx, pointer.vy)
    }
    pointer.x = x
    pointer.y = y
    last = event.timeStamp
    pointer.inside = true
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary || event.pointerType === 'touch') return
    if (event.target !== stage) {
      clear()
      return
    }
    locate(event)
    wake()
  }

  function click(event: MouseEvent) {
    if (event.defaultPrevented || event.target !== stage || event.button !== 0) return
    locate(event)
    active?.click?.(pointer.x, pointer.y)
    if ('pointerType' in event && event.pointerType === 'touch') clear()
    wake()
  }

  function select(next?: ChapterScene) {
    if (next === active) return
    if (active) {
      active.deactivate?.()
      stage.removeEventListener('pointermove', move)
      stage.removeEventListener('pointerleave', clear)
      stage.removeEventListener('pointercancel', clear)
      stage.removeEventListener('click', click)
      window.removeEventListener('blur', clear)
    }
    active = next
    bounds = undefined
    clear()
    if (!active) return
    stage.addEventListener('pointermove', move, { passive: true })
    stage.addEventListener('pointerleave', clear)
    stage.addEventListener('pointercancel', clear)
    stage.addEventListener('click', click)
    window.addEventListener('blur', clear)
  }

  return {
    pointer, select,
    resize() { bounds = undefined; clear() },
    decay(delta: number) {
      if (!pointer.speed) return
      const drag = Math.exp(-delta * 10)
      pointer.vx *= drag
      pointer.vy *= drag
      pointer.speed *= drag
      if (pointer.speed < 0.5) pointer.speed = pointer.vx = pointer.vy = 0
    },
  }
}

