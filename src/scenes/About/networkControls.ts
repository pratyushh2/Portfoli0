import { Vector2 } from 'three'
import type { NeuralScene } from './neuralScene'
import type { Signal } from './signals'

export function createNetworkControls(hero: HTMLElement, requestFrame: () => void) {
  const keyboard = hero.querySelector<HTMLButtonElement>('.about-neuron')!
  const buttons = hero.querySelectorAll<HTMLButtonElement>('[data-signal]')
  const pointer = new Vector2()
  let current: NeuralScene | undefined
  let inside = false
  let focused = -1
  let hovered = -1
  let bounds: DOMRect | undefined

  function clearPointer() {
    pointer.set(0, 0)
    inside = false
    if (hovered >= 0) hero.classList.remove('over-neuron')
    hovered = -1
    if (current) requestFrame()
  }

  function setScene(scene?: NeuralScene) {
    if (scene === current) return
    if (current) {
      hero.removeEventListener('pointermove', move)
      hero.removeEventListener('pointerleave', clearPointer)
      hero.removeEventListener('click', activate)
      window.removeEventListener('blur', clearPointer)
    }
    current = scene
    // On shorter screens the sticky stage can have settled below its
    // initial mount offset by the time the network becomes interactive.
    if (scene) {
      bounds = undefined
      hero.addEventListener('pointermove', move, { passive: true })
      hero.addEventListener('pointerleave', clearPointer)
      hero.addEventListener('click', activate)
      window.addEventListener('blur', clearPointer)
    }
    clearPointer()
    focused = -1
    if (scene && document.activeElement === keyboard) select(1)
  }

  function locate(event: MouseEvent) {
    const box = bounds ??= hero.getBoundingClientRect()
    pointer.set(2 * (event.clientX - box.left) / box.width - 1,
      1 - 2 * (event.clientY - box.top) / box.height)
    inside = event.target === hero
  }

  function move(event: PointerEvent) {
    if (!current || event.pointerType === 'touch' || !event.isPrimary) return
    locate(event)
    requestFrame()
  }

  // Native click excludes a touch pan. No pointer capture or wheel handling.
  function activate(event: MouseEvent) {
    if (!current || event.target !== hero || event.button !== 0) return
    locate(event)
    const id = current.pick(pointer)
    if (id >= 0) current.send(id)
    if (event instanceof PointerEvent && event.pointerType === 'touch') clearPointer()
    requestFrame()
  }

  function command(event: Event) {
    if (!current) return
    const action = (event.currentTarget as HTMLButtonElement).dataset.signal as Signal
    if (event.type === 'pointerenter' && (event as PointerEvent).pointerType === 'touch') return
    if (action === 'guided' && event.type !== 'click') return
    if (event.type === 'focus' && !(event.currentTarget as HTMLElement).matches(':focus-visible')) return
    current.send(action)
    requestFrame()
  }

  function select(step: number) {
    if (!current) return
    focused = current.nextVisible(focused, step)
    const node = current.graph.nodes[focused]!
    keyboard.setAttribute('aria-label', `Send signal from layer ${node.layer + 1}, neuron ${node.index + 1}`)
    requestFrame()
  }

  function focus() { select(1) }
  function blur() { focused = -1; requestFrame() }
  function key(event: KeyboardEvent) {
    if (!current) return
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    if (!forward && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp') return
    event.preventDefault()
    select(forward ? 1 : -1)
  }
  function fire() {
    if (focused >= 0) current?.send(focused)
    requestFrame()
  }

  keyboard.addEventListener('focus', focus)
  keyboard.addEventListener('blur', blur)
  keyboard.addEventListener('keydown', key)
  keyboard.addEventListener('click', fire)
  for (const button of buttons) {
    button.addEventListener('pointerenter', command)
    button.addEventListener('focus', command)
    button.addEventListener('click', command)
  }

  return {
    pointer, setScene,
    measure(rect: DOMRect) { bounds = rect },
    get inside() { return inside },
    get focused() { return focused },
    highlight(index: number) {
      if (hovered === index) return
      hovered = index
      hero.classList.toggle('over-neuron', index >= 0 && focused < 0)
    },
    dispose() {
      setScene()
      keyboard.removeEventListener('focus', focus)
      keyboard.removeEventListener('blur', blur)
      keyboard.removeEventListener('keydown', key)
      keyboard.removeEventListener('click', fire)
      for (const button of buttons) {
        button.removeEventListener('pointerenter', command)
        button.removeEventListener('focus', command)
        button.removeEventListener('click', command)
      }
    },
  }
}

