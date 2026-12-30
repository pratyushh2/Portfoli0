import {
  BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, Vector3, Vector4,
  type Scene,
} from 'three'
import vertexShader from '../../shaders/vortex/name.vert.glsl?raw'
import fragmentShader from '../../shaders/vortex/name.frag.glsl?raw'
import { heroConfig } from './heroConfig'
import { createNameSamples } from './nameSampling'

const pad = 12

// Range measurements preserve browser shaping, including the custom T/Y pair.
// This canvas is a sampling surface only. The visible heading stays in the DOM.
function sampleLetters(
  title: HTMLElement, rect: DOMRect, style: CSSStyleDeclaration, canvas: HTMLCanvasElement,
  samples: ReturnType<typeof createNameSamples>, budget: number,
) {
  // Keep mask coordinates in CSS pixels so a renderer DPR change costs no readback.
  const w = canvas.width = Math.ceil(rect.width + pad * 2)
  const h = canvas.height = Math.ceil(rect.height + pad * 2)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return false
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  ctx.lineWidth = parseFloat(style.webkitTextStrokeWidth) || 0.01
  ctx.lineJoin = 'round'
  const metrics = ctx.measureText('H')
  const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent
  const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent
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
        const baseline = (box.height + ascent - descent) / 2
        const x = box.left - rect.left + pad
        const y = box.top - rise - rect.top + pad + baseline
        glyphs.push([text[i]!, x, y])
        ctx.strokeText(text[i]!, x, y)
        ctx.fillText(text[i]!, x, y)
      }
    }
  }

  samples.sample(ctx.getImageData(0, 0, w, h).data, w, h, budget)
  if (!samples.count) return false

  // Keep the interior solid when a radial mask erodes a small patch of the edge.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineWidth += Math.min(11, parseFloat(style.fontSize) * 0.09)
  for (const [letter, x, y] of glyphs) ctx.strokeText(letter, x, y)
  return true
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
    uExit: { value: new Vector3(exit.dissolve, exit.wipeEnd, exit.flight) },
  }
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false,
  })
  const samples = createNameSamples(name.maxGrains, pad)
  const position = new BufferAttribute(samples.positions, 3)
  const index = new BufferAttribute(samples.indices, 1)
  const geometry = new BufferGeometry().setAttribute('position', position).setIndex(index)
  geometry.setDrawRange(0, 0)
  const points = new Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  points.renderOrder = 100
  scene.add(points)
  let dirty = true
  let ready = false
  let hover = false
  let lastX = NaN
  let lastY = NaN
  let lastAlpha = NaN
  let ratio = 1
  let canvas: HTMLCanvasElement | undefined
  let inkUrl = ''
  let fontKey = ''
  let generation = 0
  let idle: number | undefined
  const invalidate = () => { dirty = true }
  const fontLoaded = (event: Event) => {
    const faces = (event as FontFaceSetLoadEvent).fontfaces
    if (faces?.length && !faces.some(face => fontKey.includes(face.family.replace(/['"]/g, '')))) return
    fontKey = ''
    dirty = true
  }
  const observer = new ResizeObserver(invalidate)
  observer.observe(title)
  document.fonts.addEventListener('loadingdone', fontLoaded)

  function rebuild(base: DOMRect) {
    const style = getComputedStyle(title)
    // Visibility can already be hidden after a fast scroll past the wipe.
    // Line boxes still exist then. Measure once for the remaining flight.
    dirty = false
    const box = title.getBoundingClientRect()
    const sameSize = box.width === bounds.z && box.height === bounds.w
    bounds.set(box.left - base.left, box.top - base.top, box.width, box.height)
    size.set(base.width, base.height)
    if (!box.width || !box.height) {
      ready = false
      return
    }
    const budget = base.width < 768 ? name.mobileGrains : name.maxGrains
    const key = [title.textContent, style.fontFamily, style.fontSize, style.fontWeight,
      style.letterSpacing, style.lineHeight, style.webkitTextStrokeWidth, budget].join('|')
    if (ready && sameSize && key === fontKey) return
    const version = ++generation
    ready = false
    if (inkUrl) {
      URL.revokeObjectURL(inkUrl)
      inkUrl = ''
      title.style.removeProperty('--solid-ink')
    }
    try {
      canvas ??= document.createElement('canvas')
      if (!sampleLetters(title, box, style, canvas, samples, budget)) return
    } catch (error) {
      ready = false
      console.warn('Name sampling unavailable', error)
      return
    }
    fontKey = key
    position.needsUpdate = true
    index.needsUpdate = true
    ready = true
    // Encode asynchronously. Ignore stale results after a resize or unmount.
    canvas.toBlob(blob => {
      if (!blob || generation !== version) return
      inkUrl = URL.createObjectURL(blob)
      title.style.setProperty('--solid-ink', `url("${inkUrl}")`)
    })
  }

  function cancelPreparation() {
    if (idle === undefined) return
    cancelIdleCallback(idle)
    idle = undefined
  }

  // Warm the single mask away from entrance frames. A real hover or scroll
  // takes priority over an idle task that has not had time to run yet.
  function prepareLater() {
    if (idle !== undefined) return
    const job = requestIdleCallback(() => {
      if (idle !== job) return
      idle = undefined
      if (!dirty || document.hidden || !hero.isConnected) return
      const base = hero.getBoundingClientRect()
      if (base.bottom > 0 && base.top < innerHeight) rebuild(base)
    }, { timeout: 300 })
    idle = job
  }

  return {
    resize: invalidate,
    setRatio(dpr: number) {
      ratio = dpr
    },
    update(time: number, progress: number, allowHover: boolean, limit: number): number {
      const dissolving = progress > exit.dissolve && progress < exit.flight
      const canHover = allowHover && progress <= exit.dissolve
      const budget = document.hidden ? 0 : Math.max(0, Math.floor(limit))
      if (dirty) {
        if (!budget || (!canHover && !dissolving)) cancelPreparation()
        else if (canHover && pointer.z <= 0.01 && typeof requestIdleCallback === 'function'
          && typeof cancelIdleCallback === 'function') prepareLater()
        else {
          cancelPreparation()
          rebuild(hero.getBoundingClientRect())
        }
      }
      const x = pointer.x * size.x - bounds.x
      const y = (1 - pointer.y) * size.y - bounds.y
      const radius = name.radius
      const active = budget > 0 && ready && canHover && pointer.z > 0.01
        && x > -radius && x < bounds.z + radius && y > -radius && y < bounds.w + radius
      const range = active ? samples.hoverRange(x, y, radius, budget) : undefined
      const count = range?.count ?? (ready && dissolving ? Math.min(samples.count, budget) : 0)
      const erode = active && count > 0 && !!inkUrl
      if (erode !== hover) {
        title.classList.toggle('is-shedding', erode)
        hover = erode
      }
      if (hover) {
        const cx = Math.round((x + pad) * 2) / 2
        const cy = Math.round((y + pad) * 2) / 2
        const alpha = Math.round((1 - 0.83 * pointer.z) * 100) / 100
        if (cx !== lastX || cy !== lastY || alpha !== lastAlpha) {
          lastX = cx
          lastY = cy
          lastAlpha = alpha
          title.style.setProperty('--erosion',
            `radial-gradient(circle ${radius}px at ${cx}px ${cy}px, rgba(0,0,0,${alpha}), black)`)
        }
      }
      points.visible = count > 0
      geometry.setDrawRange(range?.start ?? 0, count)
      if (!count) return 0
      // Slightly wider grains preserve contour weight on lower quality tiers.
      const spacing = samples.spacing * Math.sqrt(samples.count / count)
      uniforms.uDiameter.value = ratio * (active ? 2.5 : Math.max(1.8, Math.min(5.4, spacing * 1.17)))
      uniforms.uTime.value = time
      uniforms.uProgress.value = progress
      return count
    },
    dispose() {
      cancelPreparation()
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
