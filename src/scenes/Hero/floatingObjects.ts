import {
  MathUtils, Raycaster, Vector2, Vector3, type Intersection, type PerspectiveCamera,
  type Scene, type Vector4,
} from 'three'
import { createSculpture, type Kind } from './sculptures'
import { heroConfig } from './heroConfig'
import { ramp } from './heroTimeline'

// Normalized anchors, reference span in CSS pixels at 1672×941, and depth.
const layout: [Kind, number, number, number, number][] = [
  ['cube', 0.783, 0.17, 128, 3.8],
  ['ico', 0.412, 0.407, 130, 3.1],
  ['network', 0.463, 0.697, 147, 2.65],
  ['code', 0.735, 0.724, 179, 2.35],
  ['ring', 0.978, 0.391, 330, 2.05],
  ['bit', 0.551, 0.085, 25, 4.8],
  ['bit', 0.52, 0.43, 24, 4.1],
  ['bit', 0.597, 0.633, 21, 5.4],
  ['bit', 0.82, 0.56, 24, 3.3],
  ['bit', 0.854, 0.77, 31, 2.5],
]

export function createFloatingObjects(hero: HTMLElement, scene: Scene, camera: PerspectiveCamera) {
  const { objects, entrance, exit } = heroConfig
  const items = layout.map(([kind, x, y, span, depth], i) => {
    const phase = i * 1.79 + 0.25
    const sculpture = createSculpture(kind, phase)
    scene.add(sculpture.root)
    return { kind, x, y, span, depth, phase, sculpture, origin: new Vector3(),
      visible: false, size: 0, hover: 0, screenX: 0, screenY: 0, hitRadius: 0 }
  })
  const ray = new Raycaster()
  const ndc = new Vector2()
  const projected = new Vector3()
  const hits: Intersection[] = []
  const lastTarget = new Vector2()
  let lastPickTime = -1
  let hovered: typeof items[number] | undefined
  const code = document.createElement('code')
  code.textContent = 'x => x * x'
  code.setAttribute('aria-hidden', 'true')
  code.className = 'hero-fragment'
  hero.append(code)
  let interactive = false
  let unit = 0
  let width = 0
  let height = 0

  function resize(view: Vector2, center: Vector2, focal: number, copyBottom: number) {
    lastPickTime = -1
    width = view.x
    height = view.y
    code.style.opacity = '0'
    unit = 1 / focal
    const title = hero.querySelector<HTMLElement>('.hero-name')!
    const row = (title.offsetTop + title.offsetHeight * 0.77) / height
    const mobile = copyBottom >= 0
    const scale = Math.min(width / 1672, height / 941) * objects.scale
    for (const item of items) {
      let { x, y } = item
      let pixels = scale * item.span
      const { kind, depth } = item
      item.visible = true
      if (mobile) {
        const free = (0.91 - copyBottom) * height
        item.visible = free > 66 && (kind === 'cube' || (kind === 'ico' && free > 125))
        x = kind === 'ico' ? 0.25 : 0.887
        y = copyBottom + free / height * (kind === 'ico' ? 0.62 : 0.3)
        pixels = Math.min(0.125 * width, free * 0.32)
      } else {
        if (kind === 'ico' || (kind === 'bit' && x === 0.52)) y = row
        if (kind === 'bit' && width < 950) item.visible = false
        if (kind === 'network' && width < 950) x = 0.56
        if ((kind === 'ring' || kind === 'network') && width < 720) item.visible = false
      }
      item.size = pixels * unit * depth
      item.origin.set((x - center.x) * width, (center.y - y) * height, -focal)
        .multiplyScalar(depth * unit)
    }
  }

  function pick(x: number, y: number) {
    if (!interactive) return
    ray.setFromCamera(ndc.set(2 * x - 1, 2 * y - 1), camera)
    let nearest: typeof items[number] | undefined
    let distance = Infinity
    for (const item of items) {
      const root = item.sculpture.root
      if (!root.visible) continue
      // Conservative projected bounds reject distant objects before mesh tests.
      const dx = (x - item.screenX) * width
      const dy = (y - item.screenY) * height
      if (dx * dx + dy * dy > item.hitRadius * item.hitRadius) continue
      hits.length = 0
      ray.intersectObject(root, true, hits)
      for (const hit of hits) {
        if (hit.object.visible && hit.distance < distance) {
          nearest = item
          distance = hit.distance
          break
        }
      }
    }
    return nearest
  }

  function update(time: number, delta: number, intro: number, progress: number,
    pointer: Vector4, target: Vector2, inside: boolean) {
    const enter = ramp(intro, ...entrance.objects)
    const vanish = ramp(progress, exit.flight, exit.light)
    const fall = ramp(progress, exit.dissolve, exit.light)
    interactive = !fall && enter > 0.5 && delta > 0
    if (!inside || !interactive) {
      hovered = undefined
      lastPickTime = -1
    } else if (!target.equals(lastTarget) || time - lastPickTime >= 1 / 15) {
      // Moving pointers are picked immediately. Under a stationary pointer
      // only slow sculpture drift can change the hit. Clicks always repick.
      lastTarget.copy(target)
      lastPickTime = time
      hovered = pick(target.x, target.y)
    }
    const dx = (pointer.x - 0.5) * pointer.z
    const dy = (pointer.y - 0.5) * pointer.z
    for (const item of items) {
      const { kind, depth, size, phase, origin, sculpture } = item
      const root = sculpture.root
      root.visible = item.visible && enter > 0 && vanish < 1
      if (!root.visible) continue
      item.hover = delta ? MathUtils.damp(item.hover, item === hovered ? 1 : 0, objects.hoverRate, delta) : 0
      const hover = item.hover
      const clock = phase + time * (0.47 + 0.03 * phase)
      const float = Math.sin(clock)
      const turn = Math.cos(clock * 0.71)
      const pull = fall ** (1.45 + 0.18 * Math.sin(phase))
      const arc = pull * 1.24
      const parallax = objects.parallax * 3 / depth
      const drift = objects.floatPixels * Math.min(1, width / 920)
      const x = origin.x + (dx * parallax + turn * drift * 0.6) * unit * depth
      const y = origin.y + (dy * parallax + float * drift * 0.85 - (1 - enter) * 29) * unit * depth
      root.position.set((x * Math.cos(arc) - y * Math.sin(arc)) * (1 - pull),
        (y * Math.cos(arc) + x * Math.sin(arc)) * (1 - pull),
        -depth - pull * pull * 14 + 0.025 * turn)
      root.scale.setScalar(size * (1 + (kind === 'ico' ? 0.13 : 0.043) * hover) * (1 - 0.75 * vanish))
      projected.copy(root.position).project(camera)
      item.screenX = (1 + projected.x) * 0.5
      item.screenY = (1 + projected.y) * 0.5
      item.hitRadius = size / (unit * depth) * 0.95
      const tiltX = MathUtils.clamp((target.x * 2 - 1 - projected.x) * 3.5, -0.35, 0.35) * hover
      const tiltY = MathUtils.clamp((target.y * 2 - 1 - projected.y) * 3.5, -0.35, 0.35) * hover
      let rx = 0.09 * float
      let ry = 0.14 * turn
      let rz = 0.07 * float
      if (kind === 'cube') {
        rx += 0.43 - tiltY
        ry += -0.52 + tiltX
        rz += 0.41
      } else if (kind === 'ring') {
        rx += 1.18 - 0.5 * tiltY
        ry += 0.02 + 0.5 * tiltX
        rz += 0.91 + tiltX * 0.3
      } else if (kind === 'ico') {
        ry += 0.11 * time
        rz += 0.32
      } else if (kind === 'code') {
        rz += 0.09
        ry -= 0.08
      }
      root.rotation.set(rx + dy * 0.08, ry + dx * 0.08 + pull * 2, rz + arc, 'ZYX')
      sculpture.update(time, hover, enter * (1 - vanish))
      if (kind === 'code' && (hover > 0.005 || code.style.opacity !== '0')) {
        code.style.opacity = hover > 0.005 && !fall ? String(hover) : '0'
        code.style.transform = `translate3d(${item.screenX * width}px,${(1 - item.screenY) * height + size / (unit * depth) * 0.42}px,0) translateX(-50%)`
      }
    }
    if ((fall || !interactive) && code.style.opacity !== '0') code.style.opacity = '0'
  }

  return {
    resize, update,
    isObject: (x: number, y: number) => !!pick(x, y),
    dispose() {
      code.remove()
      for (const item of items) {
        scene.remove(item.sculpture.root)
        item.sculpture.dispose()
      }
    },
  }
}
