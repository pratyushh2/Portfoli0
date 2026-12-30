import { heroConfig } from './heroConfig'
import { bindScenes } from '../domScenes'
import { stackedVisualTop } from '../scene'
import {
  createJourneyState, journeyConfig, measureJourney, ramp, remapOffset, sampleJourney,
  sampleReturn, sceneForHash, type JourneyLayout,
} from '../journey'

export { ramp, sceneProgress } from '../journey'

export function createHeroTimeline(hero: HTMLElement, canvas: HTMLCanvasElement) {
  const track = hero.parentElement!
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const started = performance.now()
  const { entrance, exit } = heroConfig
  const animations: Animation[] = []
  const get = (selector: string) => hero.querySelector<HTMLElement>(selector)!
  const role = get('.hero-role')
  const intro = get('.hero-intro')
  const actions = get('.hero-actions')
  const header = track.querySelector<HTMLElement>('.hero-header')!
  const footer = track.querySelector<HTMLElement>('.hero-footer')!
  const title = get('.hero-name')
  const copy = get('.hero-copy')
  const dom = bindScenes(hero)
  const state = createJourneyState()
  let layout!: JourneyLayout
  let origin = 0
  let trackTop = 0
  let lastOffset = NaN
  let returnTime = 0
  let returning = false
  let ready = true
  let attached = false
  let settled = reduced.matches
  let previousFade = -1
  let previousWipe = -1
  let previousCopy = -1
  let fallbackSize: ResizeObserver | undefined

  function enter(node: HTMLElement, timing: readonly [number, number], text = false) {
    const from = text
      ? { opacity: 0, transform: `translateY(${entrance.rise}px)`, filter: `blur(${entrance.blur}px)` }
      : { opacity: 0 }
    animations.push(node.animate([from, { opacity: 1, transform: 'none', filter: 'none' }], {
      delay: timing[0] * 1000, duration: (timing[1] - timing[0]) * 1000,
      easing: 'cubic-bezier(0.18, 0.76, 0.25, 1)', fill: 'backwards',
    }))
  }

  function finishEntrance() {
    if (settled) return
    settled = true
    for (const animation of animations) animation.cancel()
    animations.length = 0
  }

  if (!settled) {
    try {
      enter(get('.hero-ice'), entrance.background)
      enter(canvas, entrance.vortex)
      enter(get('[data-mask-line="1"]'), entrance.first, true)
      enter(get('[data-mask-line="2"]'), entrance.second, true)
      enter(role, entrance.role, true)
      enter(intro, entrance.intro, true)
      for (const node of [actions, header, footer]) enter(node, entrance.interface)
    } catch {
      finishEntrance()
    }
  }

  function paint() {
    const { hero: progress, about, returnProgress: restart } = state
    if (progress > 0 || about > 0 || returning) finishEntrance()
    const fade = ramp(progress, 0, exit.dissolve)
    if (previousFade !== fade) {
      previousFade = fade
      actions.inert = fade === 1
      role.style.opacity = intro.style.opacity = actions.style.opacity = String(1 - fade)
      role.style.translate = intro.style.translate = fade > 0 && fade < 1 ? `0 ${fade * -9}px` : ''
    }
    const alpha = returning ? ramp(restart, 0.4, 0.91) : Number(progress < exit.wipeEnd)
    if (alpha !== previousCopy) {
      previousCopy = alpha
      copy.inert = alpha < 0.9
      copy.style.visibility = alpha ? '' : 'hidden'
      copy.style.opacity = alpha === 1 ? '' : String(alpha)
      copy.style.translate = alpha && alpha < 1 ? `0 ${(1 - alpha) * 16}px` : ''
    }
    const wipe = Math.max(0, Math.min(1, (progress - exit.dissolve) / (exit.wipeEnd - exit.dissolve)))
    if (wipe !== previousWipe) {
      previousWipe = wipe
      const front = 110 - 120 * wipe
      title.style.maskImage = !wipe ? ''
        : `linear-gradient(90deg, black ${front - 7}%, transparent ${front + 7}%)`
    }
    dom.paint(state)
  }

  function scroll() {
    const y = window.scrollY
    if (returning && y <= trackTop + 1) return
    returning = false
    const offset = y - origin
    if (offset === lastOffset) return
    lastOffset = offset
    sampleJourney(layout, offset, state)
    paint()
  }

  function resize() {
    if (reduced.matches || !ready) {
      finishEntrance()
      returning = false
    }
    const height = hero.offsetHeight
    const viewport = Math.min(height, window.innerHeight)
    const excess = Math.max(0, height - viewport)
    const prior = layout
    const previousOrigin = origin
    const before = window.scrollY
    trackTop = track.getBoundingClientRect().top + before
    origin = trackTop + excess
    if (viewport <= 0) return
    layout = measureJourney(viewport, viewport < 610 || window.innerWidth < 481, reduced.matches || !ready,
      dom.measure(viewport, hero.offsetWidth || window.innerWidth))
    const mobileTop = stackedVisualTop(viewport)
    hero.style.top = `${-excess}px`
    hero.style.setProperty('--visual-top', `${mobileTop * viewport}px`)
    // The two product articles occupy real layout space between the sticky
    // stage and its tail. Only the distance after them needs a spacer.
    const tail = layout.distance - layout.projectTop - layout.length.projects + window.innerHeight
    track.style.setProperty('--runway', `${tail}px`)
    dom.resize(layout, excess)
    // Maintain the reading position after a viewport or motion preference change.
    if (prior && !returning && before > previousOrigin
        && (prior.distance !== layout.distance || prior.first !== layout.first
          || prior.unit !== layout.unit || previousOrigin !== origin)) {
      const offset = remapOffset(prior, layout, before - previousOrigin, state.active)
      window.scrollTo({ top: origin + Math.round(offset), behavior: 'instant' })
    }
    lastOffset = NaN
    scroll()
  }

  function navigate(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.altKey
        || event.metaKey || event.shiftKey || !(event.target instanceof Element)) return
    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]')
    const id = link && sceneForHash(link.hash)
    if (!link || !id) return
    event.preventDefault()
    if (location.hash !== link.hash) history.pushState(null, '', link.hash)
    dom.requestFocus(event.detail === 0 ? id : undefined)
    returning = id === 'hero' && state.active === 'contact' && !reduced.matches && ready && attached
    returnTime = 0
    const top = id === 'hero' ? trackTop : origin + layout.anchor[id]
    const instant = reduced.matches || !ready || returning
    window.scrollTo({ top, behavior: instant ? 'instant' : 'smooth' })
    lastOffset = NaN
    if (returning) {
      sampleReturn(state, 0)
      paint()
      hero.dispatchEvent(new Event('scenechange'))
    } else if (instant || Math.abs(window.scrollY - top) < 1) {
      scroll()
    }
  }

  function advanceReturn(dt: number) {
    if (!returning) return
    returnTime += dt
    const t = ramp(returnTime, 0, journeyConfig.returnSeconds)
    if (t >= 1) {
      returning = false
      lastOffset = NaN
      scroll()
      return
    }
    sampleReturn(state, t)
    paint()
  }

  function listen() {
    window.addEventListener('resize', resize)
    window.addEventListener('scroll', scroll, { passive: true })
    if (!ready && !fallbackSize && typeof ResizeObserver !== 'undefined') {
      fallbackSize = new ResizeObserver(resize)
      fallbackSize.observe(hero)
      for (const article of track.querySelectorAll('[data-project]')) fallbackSize.observe(article)
    }
  }

  function detach() {
    fallbackSize?.disconnect()
    fallbackSize = undefined
    window.removeEventListener('scroll', scroll)
    window.removeEventListener('resize', resize)
  }

  function followHash() {
    const destination = sceneForHash(location.hash)
    if (!destination) return
    returning = false
    dom.requestFocus()
    window.scrollTo({ top: destination === 'hero' ? trackTop : origin + layout.anchor[destination], behavior: 'instant' })
    lastOffset = NaN
    scroll()
  }

  resize()
  followHash()
  listen()
  window.addEventListener('hashchange', followHash)
  reduced.addEventListener('change', resize)
  track.addEventListener('click', navigate)
  return {
    // Once mounted, the shared animation frame owns both DOM and WebGL updates.
    attach() {
      attached = true
      detach()
      if (!ready) {
        ready = true
        delete hero.dataset.noNetwork
        for (const button of hero.querySelectorAll<HTMLButtonElement>('.about-copy button')) button.disabled = false
      }
    },
    scroll, state, advanceReturn,
    get products() { return dom.products },
    get returning() { return returning },
    get progress() { return state.hero },
    get aboutProgress() { return state.about },
    get reduced() { return reduced.matches },
    get introTime() { return settled ? entrance.objects[1] : (performance.now() - started) / 1000 },
    resize,
    fallback() {
      ready = attached = false
      listen()
      hero.dataset.noNetwork = ''
      for (const button of hero.querySelectorAll<HTMLButtonElement>('.about-copy button')) button.disabled = true
      resize()
      title.style.maskImage = ''
      title.classList.remove('is-shedding')
    },
    dispose() {
      detach()
      window.removeEventListener('hashchange', followHash)
      track.removeEventListener('click', navigate)
      reduced.removeEventListener('change', resize)
      finishEntrance()
      dom.dispose()
      track.style.removeProperty('--runway')
      hero.style.removeProperty('--visual-top')
      hero.style.removeProperty('top')
    },
  }
}

export type HeroTimeline = ReturnType<typeof createHeroTimeline>
