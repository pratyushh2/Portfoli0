import { webglChapters, type ChapterId, type ProductBounds, type SceneId } from './scene'
import {
  aboutInteractive, chapterInteractive, ramp, sceneIds,
  type JourneyLayout, type JourneyState,
} from './journey'
import { aboutConfig } from './About/aboutConfig'

export function bindScenes(stage: HTMLElement) {
  const track = stage.parentElement!
  const get = (selector: string) => track.querySelector<HTMLElement>(selector)!
  const markers = sceneIds.map(id => track.querySelector<HTMLElement>('#' + id)!)
  const chapters = webglChapters.map(id => {
    const root = get(`[data-chapter="${id}"]`)
    const copy = root.querySelector<HTMLElement>('.chapter-copy')
    return { id, root, copy, opacity: -1, progress: -1, enabled: false }
  })
  const navigation = Array.from(track.querySelectorAll<HTMLAnchorElement>('.hero-header nav a'))
  const projects = get('[data-chapter="projects"]')
  const filing = get('[data-project="filing"]')
  const synaps = get('[data-project="synaps"]')
  const progress = get('[data-progress]')
  const line = get('[data-progress] i')
  const counter = get('.hero-footer [data-scene]')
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
  let products: readonly [ProductBounds, ProductBounds]
  let firstProgress = -1
  let secondProgress = -1
  let discrete = false
  let reading: boolean | undefined
  let previousShift = 0
  let exitProgress = -1

  function measure(height: number, width: number) {
    // The relative offset excludes entrance transforms. Layout is sampled only
    // on size or font changes, never from the scroll handler.
    function bounds(article: HTMLElement): ProductBounds {
      const demo = article.querySelector<HTMLElement>('[data-demo]')!
      return { x: demo.offsetLeft / width, y: demo.offsetTop / height,
        width: demo.offsetWidth / width, height: demo.offsetHeight / height }
    }
    products = [bounds(filing), bounds(synaps)]
    return [filing.offsetHeight, synaps.offsetHeight] as const
  }

  function resize(layout: JourneyLayout, excess: number) {
    projects.style.marginTop = (layout.projectTop - layout.unit) + 'px'
    discrete = layout.discrete
    firstProgress = secondProgress = -1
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
    about.style.translate = fade > 0 && fade < 1 ? `0 ${-12 * fade}px` : ''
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
    track.dataset.scene = stage.dataset.scene = id
    for (const link of navigation) {
      if (link.hash === '#' + id) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
    counter.textContent = '0' + (sceneIds.indexOf(id) + 1) + ' / 06'
    cue.hidden = id !== 'hero'
    restart.hidden = id !== 'contact'
    progress.hidden = id === 'hero' || id === 'contact'
  }

  function paintProjects(state: JourneyState) {
    const visible = state.firstTop < 0.9 && state.projectBottom > 0.08 && !state.returnProgress
    if (visible !== reading) {
      reading = visible
      projects.inert = !visible
      projects.toggleAttribute('data-active', visible)
      track.toggleAttribute('data-reading', visible)
    }
    if (!visible) return
    const exit = discrete ? 0 : ramp(state.education.enter, 0.53, 0.91)
    if (exitProgress !== exit) {
      synaps.style.setProperty('--demo-exit', String(exit))
      exitProgress = exit
    }
    // An illustration may be below its copy on narrow screens. Each reveal
    // follows its own top edge. Project text and links remain fully readable.
    const first = discrete ? 1 : ramp(1 - state.firstTop - products[0].y, 0, Math.min(0.9, products[0].height + 0.08))
    const second = discrete ? 1 : ramp(1 - state.secondTop - products[1].y, 0, Math.min(0.9, products[1].height + 0.08))
    if (firstProgress !== first) {
      filing.style.setProperty('--project-01', String(first))
      firstProgress = first
    }
    if (secondProgress !== second) {
      synaps.style.setProperty('--project-02', String(second))
      secondProgress = second
    }
  }

  function paint(state: JourneyState) {
    if (previousShift !== state.stageShift) {
      previousShift = state.stageShift
      stage.style.translate = previousShift ? '0 ' + previousShift + 'px' : ''
    }
    setActive(state.active)
    paintProjects(state)
    if (!progress.hidden) line.style.transform = 'scaleX(' + state.fraction + ')'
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
    measure, resize, paint,
    get products() { return products },
    requestFocus(id?: SceneId) { focusTarget = id },
    dispose() {
      stage.style.translate = ''
      projects.style.removeProperty('margin-top')
      projects.inert = false
      projects.removeAttribute('data-active')
      track.removeAttribute('data-reading')
      for (const marker of markers) marker.style.removeProperty('top')
      for (const chapter of chapters) {
        chapter.root.inert = true
        chapter.root.removeAttribute('data-active')
      }
    },
  }
}

