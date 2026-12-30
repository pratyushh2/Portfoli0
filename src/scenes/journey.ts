import { heroConfig } from './Hero/heroConfig'
import { aboutConfig } from './About/aboutConfig'
import { chapterIds, type ChapterId, type SceneId } from './scene'

export const sceneIds = ['hero', 'about', ...chapterIds] as const
const sceneLabels: Record<SceneId, string> = {
  hero: 'Hero', about: 'About', skills: 'Skills', projects: 'Projects',
  education: 'Education', contact: 'Contact',
}

export function sceneLabel(state: JourneyState, returning: boolean) {
  if (returning) return 'Contact → Hero'
  if (state.hero > heroConfig.exit.light && state.about < aboutConfig.scroll.assembly) return 'Hero → About'
  if (state.skills.enter > 0 && state.skills.enter < 1) return 'About → Skills'
  if (state.projects.enter > 0 && state.projects.enter < 1) return 'Skills → Projects'
  if (state.education.enter > 0 && state.education.enter < 1) return 'Projects → Education'
  if (state.contact.enter > 0 && state.contact.enter < 1) return 'Education → Contact'
  return sceneLabels[state.active]
}

// Distances are viewport heights. The outgoing scene remains available during
// the first part of its successor's interval, so overlap costs no extra scroll.
export const journeyConfig = {
  skills: { distance: 1.13, entry: 0.31, anchor: 0.55 },
  // The default is two 112svh articles. At runtime use their measured heights
  // so wrapping, zoom and translations never impose an internal scroll area.
  projects: { distance: 2.24, entry: 0.30, lead: 0.91 },
  education: { distance: 1.82, entry: 0.43, anchor: 0.84, formed: 0.20 },
  contact: { distance: 0.78, entry: 0.43, anchor: 0.86 },
  returnSeconds: 0.78,
} as const

export function ramp(value: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function sceneProgress(offset: number, heroDistance: number, aboutDistance: number,
  result = { hero: 0, about: 0 }) {
  if (!heroDistance) {
    result.hero = result.about = Number(offset >= aboutDistance / 2)
  } else {
    result.hero = Math.min(1, Math.max(0, offset / heroDistance))
    result.about = Math.min(1, Math.max(0, (offset - heroDistance) / aboutDistance))
  }
  return result
}

export function sceneForHash(hash: string): SceneId | undefined {
  const id = hash.slice(1)
  return sceneIds.find(scene => scene === id)
}

export function measureJourney(height: number, compact: boolean, discrete: boolean,
  articleHeights?: readonly [number, number]) {
  const unit = Math.max(1, Math.round(height))
  const hero = discrete ? 0 : Math.round(unit * heroConfig.exit.distance)
  const about = discrete ? unit : Math.round(unit * aboutConfig.scroll.distance)
  const anchor = { hero: 0, about: discrete ? unit : hero + Math.ceil(about * aboutConfig.scroll.anchor),
    skills: 0, projects: 0, education: 0, contact: 0 }
  const start = { skills: 0, projects: 0, education: 0, contact: 0 }
  const length = { ...start }
  const unitArticle = Math.round(unit * journeyConfig.projects.distance / 2)
  const first = articleHeights?.[0] || unitArticle
  const second = articleHeights?.[1] || unitArticle
  const lead = Math.round(unit * journeyConfig.projects.lead)
  let distance = hero + about
  for (const id of chapterIds) {
    start[id] = distance
    if (id === 'projects') {
      length[id] = first + second
      anchor[id] = distance + lead + Math.round(Math.min(0.06 * unit, Math.max(0, first - unit) / 2))
    } else {
      const config = journeyConfig[id]
      const shorten = compact && id !== 'education'
      length[id] = discrete ? unit : Math.round(unit * config.distance * (shorten ? 0.82 : 1))
      anchor[id] = distance + (discrete ? unit : Math.ceil(length[id] * config.anchor))
    }
    distance += length[id]
  }
  const projectTop = start.projects + lead
  const projectEntry = Math.round(2 * unitArticle) * journeyConfig.projects.entry
  return { hero, about, anchor, start, length, distance, discrete, unit, first, second, projectTop, projectEntry }
}

export type JourneyLayout = ReturnType<typeof measureJourney>

// Preserve local progress on rotation, including at the compact breakpoint
// where only the later chapters change length. Switching animation modes
// lands at the current chapter's accessible, fully readable anchor.
export function remapOffset(old: JourneyLayout, next: JourneyLayout, offset: number, active: SceneId) {
  // Only an exact hash destination should snap on rotation. An adjacent
  // fractional native offset still represents a scroll in progress.
  if (offset === old.anchor[active]) return next.anchor[active]
  // Wrapping can double either article's height without changing the
  // viewport. Map the approach and each reading interval separately so
  // reflow cannot move an in-progress handoff into the next scene.
  if (offset >= old.start.projects && offset < old.start.education) {
    if (offset < old.projectTop) {
      const t = (offset - old.start.projects) / (old.projectTop - old.start.projects)
      return next.start.projects + t * (next.projectTop - next.start.projects)
    }
    const oldSecond = old.projectTop + old.first
    const nextSecond = next.projectTop + next.first
    if (offset < oldSecond) return next.projectTop + (offset - old.projectTop) * next.first / old.first
    const t = (offset - oldSecond) / (old.start.education - oldSecond)
    return nextSecond + t * (next.start.education - nextSecond)
  }
  if (old.discrete !== next.discrete) return next.anchor[active]
  if (offset <= 0) return 0
  if (offset >= old.distance) return next.distance
  if (offset < old.hero) return next.hero * offset / old.hero
  if (offset <= old.start.skills) return next.hero + next.about * (offset - old.hero) / old.about
  for (const id of chapterIds) {
    const t = (offset - old.start[id]) / old.length[id]
    if (t <= 1) return next.start[id] + t * next.length[id]
  }
  return next.distance
}

function chapterState() {
  return { progress: 0, enter: 0, exit: 0, opacity: 0, text: 0 }
}

export function createJourneyState() {
  return {
    hero: 0, about: 0, active: 'hero' as SceneId, returnProgress: 0, fraction: 0,
    firstTop: 0, secondTop: 0, projectBottom: 0, stageShift: 0,
    skills: chapterState(), projects: chapterState(), education: chapterState(), contact: chapterState(),
  }
}

export type JourneyState = ReturnType<typeof createJourneyState>
export type ChapterState = JourneyState[ChapterId]

// Mutate a stable record shared by the DOM and WebGL. Every field is a pure
// function of scroll offset, including when the user skips several scenes.
export function sampleJourney(layout: JourneyLayout, offset: number, state: JourneyState) {
  sceneProgress(offset, layout.hero, layout.about, state)
  state.returnProgress = 0
  state.fraction = Math.min(1, Math.max(0, offset / layout.distance))
  state.firstTop = (layout.projectTop - offset) / layout.unit
  state.secondTop = state.firstTop + layout.first / layout.unit
  state.projectBottom = state.secondTop + layout.second / layout.unit
  state.stageShift = 0
  // With motion off, let Skills scroll out with the first article and
  // Education scroll in with the last. No animation clock or blank gap.
  if (layout.discrete) {
    if (offset > layout.start.projects && offset < layout.projectTop) {
      state.stageShift = layout.start.projects - offset
    } else if (offset > layout.start.education) {
      state.stageShift = Math.max(0, layout.projectTop + layout.length.projects - offset)
    }
  }
  state.active = state.about >= 0.1 ? 'about' : 'hero'
  let previous: ChapterState | undefined
  for (const id of chapterIds) {
    const part = state[id]
    const fraction = (offset - layout.start[id]) / layout.length[id]
    part.progress = layout.discrete ? Number(fraction >= 0.5) : Math.min(1, Math.max(0, fraction))
    // Neither a tall mobile article nor a late font load can stretch the
    // network-to-demo transition over the actual reading space.
    part.enter = id === 'projects'
      ? (layout.discrete ? Number(offset >= layout.projectTop)
        : ramp(offset - layout.start.projects, 0, layout.projectEntry))
      : ramp(part.progress, 0, journeyConfig[id].entry)
    if (id === 'education') {
      if (layout.discrete && fraction > 0) part.enter = part.progress = 1
      // The school gets a full reading interval after the last article leaves.
      const { entry, formed } = journeyConfig.education
      part.progress = part.progress < entry ? formed * part.progress / entry
        : formed + (1 - formed) * (part.progress - entry) / (1 - entry)
    }
    part.exit = 0
    part.text = id === 'education' ? ramp(part.enter, 0.87, 1) : ramp(part.enter, 0.37, 0.92)
    part.opacity = id === 'skills' ? ramp(part.enter, 0.7, 0.99) : ramp(part.enter, 0.34, 0.96)
    if (part.enter >= 0.5) state.active = id
    if (previous) {
      previous.exit = part.enter
      previous.text *= 1 - ramp(part.enter, 0.04, 0.49)
      previous.opacity *= 1 - ramp(part.enter, 0.03, 0.64)
    }
    previous = part
  }
  if (state.stageShift && Math.abs(state.stageShift) > 0.5 * layout.unit) state.active = 'projects'
  return state
}

// A direct link from the closing wave bypasses the four intermediate scenes.
// The synthetic handoff never takes ownership of wheel or touch input.
export function sampleReturn(state: JourneyState, t: number) {
  state.hero = state.about = 0
  state.fraction = 1 - t
  state.stageShift = 0
  state.firstTop = state.secondTop = state.projectBottom = 2
  state.returnProgress = t
  state.active = t < 0.5 ? 'contact' : 'hero'
  for (const id of chapterIds) {
    const part = state[id]
    const contact = id === 'contact'
    part.progress = part.enter = Number(contact)
    part.exit = contact ? t : 0
    part.opacity = contact ? 1 - ramp(t, 0.02, 0.68) : 0
    part.text = contact ? 1 - ramp(t, 0, 0.4) : 0
  }
}

export function chapterInteractive(state: JourneyState, id: ChapterId) {
  return state.active === id && state[id].text >= 0.75 && !state.returnProgress && !state.stageShift
}

export function aboutInteractive(state: JourneyState) {
  return state.about >= aboutConfig.scroll.action[1] && state.skills.enter < 0.12
}

