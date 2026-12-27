import { heroConfig } from './heroConfig'
import { aboutConfig } from '../About/aboutConfig'

export function ramp(value: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function sceneProgress(offset: number, heroDistance: number, aboutDistance: number,
  result = { hero: 0, about: 0 }) {
  // Reduced motion and CSS fallback switch directly between the two readable states.
  if (!heroDistance) {
    result.hero = result.about = Number(offset >= aboutDistance / 2)
  } else {
    result.hero = Math.min(1, Math.max(0, offset / heroDistance))
    result.about = Math.min(1, Math.max(0, (offset - heroDistance) / aboutDistance))
  }
  return result
}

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
  const header = get('.hero-header')
  const footer = get('.hero-footer')
  const title = get('.hero-name')
  const copy = get('.hero-copy')
  const link = get('a[href="#about"]')
  const counter = get('[data-scene]')
  const about = get('.about-copy')
  const ice = get('.about-ice')
  const heading = get('#about-title')
  const paragraph = get('.about-copy p')
  const follow = get('.about-action')
  const { scroll: timing, transition } = aboutConfig
  let lines = 1
  let aboutDistance = 0
  let aboutProgress = 0
  let distance = 0
  let origin = 0
  let progress = 0
  let ready = true
  let settled = reduced.matches
  const state = { hero: 0, about: 0 }
  let previousFade = -1
  let previousUI = -1
  let previousWipe = -1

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

  function revealAbout(p: number) {
    const visible = p >= timing.heading[0]
    about.style.visibility = visible ? 'visible' : 'hidden'
    about.inert = p < timing.action[1]
    ice.style.opacity = String(ramp(p, 0, timing.assembly))
    if (!visible) return
    const headingFade = ramp(p, ...timing.heading)
    heading.style.opacity = String(headingFade)
    heading.style.transform = headingFade === 1 ? '' : `translateY(${transition.rise * (1 - headingFade)}px)`
    heading.style.filter = headingFade === 1 ? '' : `blur(${transition.blur * (1 - headingFade)}px)`
    follow.style.opacity = String(ramp(p, ...timing.action))

    // Mask the browser's actual line boxes. The paragraph and inline controls
    // never need splitting, reparenting or reflowing during scroll.
    const [start, end] = timing.lines
    if (p >= end) {
      paragraph.style.maskImage = ''
      return
    }
    const stops = []
    for (let i = 0; i < lines; i++) {
      const t = (p - start) / (end - start)
      const delay = 0.6 * i / Math.max(1, lines - 1)
      const alpha = ramp(t, delay, delay + 0.4)
      stops.push(`rgb(0 0 0 / ${alpha}) ${100 * i / lines}% ${100 * (i + 1) / lines}%`)
    }
    paragraph.style.maskImage = `linear-gradient(to bottom, ${stops.join(',')})`
  }

  function scroll() {
    const next = sceneProgress(window.scrollY - origin, distance, aboutDistance, state)
    if (next.hero === progress && next.about === aboutProgress) return
    const updateAbout = Math.min(timing.action[1], next.about) !== Math.min(timing.action[1], aboutProgress)
    progress = next.hero
    aboutProgress = next.about
    if (progress > 0) finishEntrance()
    const fade = ramp(progress, 0, exit.dissolve)
    if (previousFade !== fade) {
      previousFade = fade
      role.style.opacity = intro.style.opacity = actions.style.opacity = String(1 - fade)
      role.style.filter = intro.style.filter = fade > 0 && fade < 1 ? `blur(${fade * 5}px)` : ''
    }
    const ui = 1 - ramp(progress, 0.08, exit.flight) + ramp(aboutProgress, 0.1, timing.assembly)
    if (previousUI !== ui) {
      previousUI = ui
      header.style.opacity = footer.style.opacity = String(ui)
      if (header.inert !== (ui === 0)) header.inert = footer.inert = ui === 0
    }
    if (copy.inert !== (progress >= exit.flight)) {
      copy.inert = progress >= exit.flight
      copy.style.visibility = copy.inert ? 'hidden' : ''
    }
    const active = aboutProgress >= 0.1
    if (active !== link.hasAttribute('aria-current')) {
      if (active) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
      counter.textContent = active ? '02 / 06' : '01 / 06'
    }
    if (updateAbout) revealAbout(aboutProgress)
    const wipe = Math.max(0, Math.min(1, (progress - exit.dissolve) / (exit.flight - exit.dissolve)))
    if (wipe === previousWipe) return
    previousWipe = wipe
    const front = 110 - 120 * wipe
    title.style.maskImage = !wipe ? ''
      : `linear-gradient(90deg, black ${front - 7}%, transparent ${front + 7}%)`
  }

  function resize() {
    if (reduced.matches) finishEntrance()
    const excess = Math.max(0, hero.offsetHeight - window.innerHeight)
    origin = track.getBoundingClientRect().top + window.scrollY + excess
    const viewport = Math.min(hero.offsetHeight, window.innerHeight)
    distance = ready && !reduced.matches ? Math.round(window.innerHeight * exit.distance) : 0
    aboutDistance = Math.round(viewport * (distance ? timing.distance : 1))
    lines = Math.max(1, Math.round(paragraph.offsetHeight / parseFloat(getComputedStyle(paragraph).lineHeight)))
    hero.style.top = `${-excess}px`
    track.style.setProperty('--runway', `${distance + aboutDistance + window.innerHeight - viewport}px`)
    track.style.setProperty('--about-anchor', `${excess + distance + Math.ceil(aboutDistance * timing.anchor)}px`)
    aboutProgress = -1
    scroll()
  }

  resize()
  if (window.location.hash === '#about' && !window.scrollY) {
    document.getElementById('about')?.scrollIntoView({ behavior: 'instant' })
    scroll()
  }
  window.addEventListener('resize', resize)
  window.addEventListener('scroll', scroll, { passive: true })
  reduced.addEventListener('change', resize)
  return {
    // Once mounted, the shared animation frame owns both DOM and WebGL updates.
    attach() {
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', resize)
    },
    scroll,
    get progress() { return progress },
    get aboutProgress() { return aboutProgress },
    get reduced() { return reduced.matches },
    get introTime() { return settled ? entrance.objects[1] : (performance.now() - started) / 1000 },
    resize,
    fallback() {
      ready = false
      window.addEventListener('resize', resize)
      window.addEventListener('scroll', scroll, { passive: true })
      hero.dataset.noNetwork = ''
      for (const button of about.querySelectorAll('button')) button.disabled = true
      finishEntrance()
      resize()
      title.style.maskImage = ''
      title.classList.remove('is-shedding')
    },
    dispose() {
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', scroll)
      reduced.removeEventListener('change', resize)
      finishEntrance()
      track.style.removeProperty('--runway')
      track.style.removeProperty('--about-anchor')
      hero.style.removeProperty('top')
    },
  }
}

export type HeroTimeline = ReturnType<typeof createHeroTimeline>
