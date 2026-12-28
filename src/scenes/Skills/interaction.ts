import type { SkillCategory } from '../../data/skills'

type TechnologyInput = 'hovered' | 'focused' | 'selected'

export interface SkillDisclosure {
  open: SkillCategory | null
  hovered: number | null
  focused: number | null
  selected: number | null
}

export const closedSkills: SkillDisclosure = {
  open: null, hovered: null, focused: null, selected: null,
}

export function revealCategory(state: SkillDisclosure, category: SkillCategory) {
  return state.open === category ? state : { ...closedSkills, open: category }
}

export function toggleCategory(state: SkillDisclosure, category: SkillCategory) {
  return state.open === category ? closedSkills : revealCategory(state, category)
}

export function setTechnology(state: SkillDisclosure, category: SkillCategory, input: TechnologyInput, index: number | null) {
  if (state.open !== category || state[input] === index) return state
  return { ...state, [input]: index }
}

export function highlightedTechnology(state: SkillDisclosure) {
  return state.hovered ?? state.focused ?? state.selected
}
