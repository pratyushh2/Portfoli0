import {
  BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, Vector4,
  type Scene,
} from 'three'
import vertexShader from '../../shaders/vortex/name.vert.glsl?raw'
import fragmentShader from '../../shaders/vortex/name.frag.glsl?raw'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import { heroConfig } from './heroConfig'

const pad = 12

// Range measurements preserve browser shaping, including the custom T/Y pair.
// This canvas is a sampling surface only. The visible heading stays in the DOM.
function sampleLetters(title: HTMLElement, ratio: number, budget: number) {
  const rect = title.getBoundingClientRect()
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.ceil((rect.width + pad * 2) * ratio)
  const h = canvas.height = Math.ceil((rect.height + pad * 2) * ratio)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.scale(ratio, ratio)
  const style = getComputedStyle(title)
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  ctx.lineWidth = parseFloat(style.webkitTextStrokeWidth) || 0.01
  ctx.lineJoin = 'round'
  const metrics = ctx.measureText('H')
  const range = document.createRange()
  const glyphs: [string, number, number][] = []
  for (const line of title.querySelectorAll<HTMLElement>('[data-mask-line]')) {
    const transform = getComputedStyle(line).transform
    const rise = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? ''
      for (let i = 0; i < text.length; i++) {
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const box = range.getBoundingClientRect()
        const baseline = (box.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
        const x = box.left - rect.left + pad
        const y = box.top - rise - rect.top + pad + baseline
        glyphs.push([text[i]!, x, y])
        ctx.strokeText(text[i]!, x, y)
        ctx.fillText(text[i]!, x, y)
      }
    }
  }

  const alpha = ctx.getImageData(0, 0, w, h).data
  const random = seededRandom(237)
  const edges: number[] = []
  const fill: number[] = []
  const step = Math.max(ratio * 1.45, Math.sqrt(w * h / (budget * 2)))
  const margin = Math.ceil(5 * ratio)
  const ink = (x: number, y: number) => alpha[(y * w + x) * 4 + 3]! > 90
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const px = Math.floor(x + step * random())
      const py = Math.floor(y + step * random())
      if (!ink(px, py)) continue
      const interior = ink(px + margin, py) && ink(px - margin, py)
        && ink(px, py + margin) && ink(px, py - margin)
      const vertices = interior ? fill : edges
      vertices.push(px / ratio - pad, py / ratio - pad, (interior ? 0 : 1) + random())
    }
  }

  // Keep the interior solid when a radial mask erodes a small patch of the edge.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineWidth += Math.min(11, parseFloat(style.fontSize) * 0.09)
  for (const [letter, x, y] of glyphs) ctx.strokeText(letter, x, y)
  const vertices = new Float32Array(edges.length + fill.length)
  vertices.set(edges)
  vertices.set(fill, edges.length)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(vertices, 3))
  return { geometry, canvas, edgeCount: edges.length / 3, diameter: step * 1.55 / ratio }
}

export function createNameParticles(hero: HTMLElement, scene: Scene, pointer: Vector4, center: Vector2) {
  const title = hero.querySelector<HTMLElement>('.hero-name')!
  const { name, exit } = heroConfig
  const bounds = new Vector4()
  const size = new Vector2()
  const uniforms = {
    uBox: { value: bounds }, uSize: { value: size }, uCenter: { value: center },
    uCursor: { value: pointer }, uTime: { value: 0 }, uProgress: { value: 0 },
    uDiameter: { value: 1 }, uRadius: { value: name.radius }, uDrift: { value: name.drift },
    uExit: { value: new Vector2(exit.dissolve, exit.flight) },
  }
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false,
  })
  const points = new Points(new BufferGeometry(), material)
  points.frustumCulled = false
  points.visible = false
  points.renderOrder = 100
  scene.add(points)
  let dirty = true
  let ready = false
  let hover = false
  let lastErosion = ''
  let ratio = 1
  let diameter = 1
  let sampleRatio = 0
  let edgeCount = 0
  let inkUrl = ''
  let fontChanged = true
  let generation = 0
  const invalidate = () => { dirty = true }
  const fontLoaded = () => { fontChanged = dirty = true }
  const observer = new ResizeObserver(invalidate)
  observer.observe(title)
  document.fonts.addEventListener('loadingdone', fontLoaded)

  function rebuild() {
    dirty = false
    const base = hero.getBoundingClientRect()
    const box = title.getBoundingClientRect()
    const sameSize = box.width === bounds.z && box.height === bounds.w
    bounds.set(box.left - base.left, box.top - base.top, box.width, box.height)
    size.set(base.width, base.height)
    if (!box.width || !box.height) return
    const dpr = Math.min(window.devicePixelRatio, 1.5)
    if (ready && sameSize && !fontChanged && dpr === sampleRatio) return
    sampleRatio = dpr
    fontChanged = false
    let mask
    try {
      mask = sampleLetters(title, sampleRatio,
        base.width < 768 ? name.mobileGrains : name.maxGrains)
    } catch (error) {
      ready = false
      console.warn('Name sampling unavailable', error)
      return
    }
    if (!mask) return
    points.geometry.dispose()
    points.geometry = mask.geometry
    edgeCount = mask.edgeCount
    diameter = mask.diameter
    uniforms.uDiameter.value = diameter * ratio
    // Encode asynchronously. Ignore stale results after a resize or unmount.
    const version = ++generation
    mask.canvas.toBlob(blob => {
      if (!blob || generation !== version) return
      if (inkUrl) URL.revokeObjectURL(inkUrl)
      inkUrl = URL.createObjectURL(blob)
      title.style.setProperty('--solid-ink', `url("${inkUrl}")`)
    })
    ready = true
  }

  return {
    resize: invalidate,
    setRatio(dpr: number) {
      ratio = dpr
      uniforms.uDiameter.value = diameter * dpr
    },
    update(time: number, progress: number, allowHover: boolean) {
      if (dirty && progress < exit.light && (allowHover || progress > exit.dissolve)) rebuild()
      const x = pointer.x * size.x - bounds.x
      const y = (1 - pointer.y) * size.y - bounds.y
      const radius = name.radius
      const active = ready && allowHover && progress <= exit.dissolve && pointer.z > 0.01
        && x > -radius && x < bounds.z + radius && y > -radius && y < bounds.w + radius
      if (active !== hover) {
        title.classList.toggle('is-shedding', active)
        hover = active
      }
      if (active) {
        const erosion = `radial-gradient(circle ${radius}px at ${(x + pad).toFixed(1)}px ${(y + pad).toFixed(1)}px, rgba(0,0,0,${(1 - 0.83 * pointer.z).toFixed(3)}), black)`
        if (erosion !== lastErosion) title.style.setProperty('--erosion', erosion)
        lastErosion = erosion
      }
      points.visible = active || (ready && progress > exit.dissolve && progress < exit.light)
      if (!points.visible) return
      points.geometry.setDrawRange(0, active ? edgeCount : Infinity)
      uniforms.uTime.value = time
      uniforms.uProgress.value = progress
    },
    dispose() {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fontLoaded)
      generation++
      if (inkUrl) URL.revokeObjectURL(inkUrl)
      title.classList.remove('is-shedding')
      title.style.removeProperty('--solid-ink')
      title.style.removeProperty('--erosion')
      scene.remove(points)
      points.geometry.dispose()
      material.dispose()
    },
  }
}
