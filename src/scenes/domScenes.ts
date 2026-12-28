import { chapterIds, type ChapterId, type SceneId } from './scene'
import {
  aboutInteractive, chapterInteractive, ramp, sceneIds,
  type JourneyLayout, type JourneyState,
} from './journey'
import { aboutConfig } from './About/aboutConfig'

export function bindScenes(stage: HTMLElement) {
  const track = stage.parentElement!
  const get = (selector: string) => stage.querySelector<HTMLElement>(selector)!
  const markers = sceneIds.map(id => track.querySelector<HTMLElement>('#' + id)!)
  const chapters = chapterIds.map(id => {
    const root = get(`[data-chapter="${id}"]`)
    const copy = root.querySelector<HTMLElement>('.chapter-copy')
    return { id, root, copy, opacity: -1, progress: -1, enabled: false }
  })
  const navigation = Array.from(stage.querySelectorAll<HTMLAnchorElement>('.hero-header nav a'))
  const counter = get('[data-scene]')
  const cue = get('[data-scroll-cue]')
  const restart = get('[data-restart]')
  const about = get('.about-copy')
  const ice = get('.about-ice')
  const heading = get('#about-title')
  const paragraph = get('.about-copy p')
  const follow = get('.about-action')
  const { scroll: timing, transition } = aboutConfig
  let active: SceneId | undefined
  let lastReveal = -1
  let lastExit = -1
  let lines = 1
  let focusTarget: SceneId | undefined

  function resize(layout: JourneyLayout, excess: number) {
    for (let index = 0; index < markers.length; index++) {
      const id = sceneIds[index]!
      markers[index]!.style.top = (id === 'hero' ? 0 : excess + layout.anchor[id]) + 'px'
    }
    lines = Math.max(1, Math.round(paragraph.offsetHeight / parseFloat(getComputedStyle(paragraph).lineHeight)))
    lastReveal = -1
  }

  function revealAbout(state: JourneyState) {
    const p = Math.min(timing.action[1], state.about)
    const exit = state.skills.enter
    if (lastReveal === p && lastExit === exit) return
    const revealChanged = lastReveal !== p || lastExit >= 0.49
    lastReveal = p
    lastExit = exit
    const fade = ramp(exit, 0, 0.49)
    const visible = p >= timing.heading[0] && fade < 1
    about.style.visibility = visible ? 'visible' : 'hidden'
    about.inert = !aboutInteractive(state)
    about.style.opacity = String(1 - fade)
    about.style.filter = fade > 0 && fade < 1 ? `blur(${fade * 7}px)` : ''
    ice.style.opacity = String(ramp(p, 0, timing.assembly) * (1 - exit))
    if (!visible || !revealChanged) return
    const headingFade = ramp(p, ...timing.heading)
    heading.style.opacity = String(headingFade)
    heading.style.transform = headingFade === 1 ? '' : `translateY(${transition.rise * (1 - headingFade)}px)`
    heading.style.filter = headingFade === 1 ? '' : `blur(${transition.blur * (1 - headingFade)}px)`
    follow.style.opacity = String(ramp(p, ...timing.action))

    // Mask actual line boxes without reparenting text or inline controls.
    const [start, end] = timing.lines
    if (p >= end) {
      paragraph.style.maskImage = ''
      return
    }
    let mask = 'linear-gradient(to bottom'
    for (let i = 0; i < lines; i++) {
      const t = (p - start) / (end - start)
      const delay = 0.6 * i / Math.max(1, lines - 1)
      const alpha = ramp(t, delay, delay + 0.4)
      mask += `,rgb(0 0 0 / ${alpha}) ${100 * i / lines}% ${100 * (i + 1) / lines}%`
    }
    paragraph.style.maskImage = mask + ')'
  }

  function setActive(id: SceneId) {
    if (active === id) return
    active = id
    stage.dataset.scene = id
    for (const link of navigation) {
      if (link.hash === '#' + id) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
    counter.textContent = '0' + (sceneIds.indexOf(id) + 1) + ' / 06'
    cue.hidden = id === 'contact'
    restart.hidden = !cue.hidden
  }

  function paint(state: JourneyState) {
    setActive(state.active)
    revealAbout(state)
    for (const chapter of chapters) {
      const { root, copy, id } = chapter
      const part = state[id]
      if (chapter.opacity !== part.text) {
        root.style.visibility = part.text > 0 ? 'visible' : 'hidden'
        root.style.opacity = String(part.text)
        if (copy) copy.style.translate = part.text === 1 ? '' : `0 ${(part.exit ? -14 : 24) * (1 - part.text)}px`
        chapter.opacity = part.text
      }
      if (part.progress !== chapter.progress && part.text > 0) {
        root.style.setProperty('--progress', String(part.progress))
        chapter.progress = part.progress
      }
      const enabled = chapterInteractive(state, id)
      if (enabled !== chapter.enabled) {
        chapter.enabled = enabled
        root.inert = !enabled
        root.toggleAttribute('data-active', enabled)
        if (!enabled) root.dispatchEvent(new Event('chapterleave'))
      }
    }

    if (focusTarget && focusTarget === active && !state.returnProgress) {
      const ready = focusTarget === 'hero' ? !state.hero : focusTarget === 'about'
        ? aboutInteractive(state) : state[focusTarget as ChapterId].text === 1
      if (ready) {
        const target = focusTarget === 'hero' ? get('#hero-name') : focusTarget === 'about'
          ? heading : get(`[data-chapter="${focusTarget}"] h2`)
        target.tabIndex = -1
        target.focus({ preventScroll: true })
        focusTarget = undefined
      }
    }
  }

  return {
    resize, paint,
    requestFocus(id?: SceneId) { focusTarget = id },
    dispose() {
      for (const marker of markers) marker.style.removeProperty('top')
      for (const chapter of chapters) {
        chapter.root.inert = true
        chapter.root.removeAttribute('data-active')
      }
    },
  }
}

