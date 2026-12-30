import type { SkillCategory } from '../../data/skills'
import { edgeBetween, edges, nodeCount } from './network'

interface PulseLink {
  edge: number
  delay: number
  gain: number
  reverse?: boolean
}

function route(path: readonly number[], step: number, delay = 0, gain = 1): PulseLink[] {
  return path.slice(1).map((to, index) => ({ edge: edgeBetween(path[index]!, to), delay: delay + index * step, gain }))
}

const categoryRoutes = {
  ai: [...route([1, 6, 10, 15], 0.28), ...route([6, 9, 14], 0.25, 0.34, 0.53)],
  frontend: [...route([3, 7, 11, 15], 0), ...route([11, 14], 0, 0.19, 0.84)],
  backend: [...route([0, 4, 8, 12], 0.23), ...route([5, 9, 12], 0.24, 0.49), ...route([4, 9], 0, 0.37, 0.47)],
  languages: [...route([2, 5, 9, 13], 0.4), ...route([0, 6, 9, 14], 0.33, 1.41, 0.7)],
} satisfies Record<SkillCategory, PulseLink[]>

const categoryPeriod = { ai: 4.6, frontend: 3.7, backend: 4.9, languages: 5.1 }
const idleRoutes = [route([2, 5, 10, 15], 0.31), route([0, 4, 9, 14], 0.29), route([3, 6, 8, 12], 0.36)]
const neighbors = Array.from({ length: nodeCount }, (_, node) => edges.flatMap(({ from, to }, edge) => (
  from === node || to === node ? [{ edge, delay: edge % 3 * 0.037, gain: 1, reverse: to === node }] : []
)))

const travel = 0.44
const afterglow = 0.38
const idlePeriod = 6.3
const idleWait = 3.7
const span = (links: readonly PulseLink[]) => Math.max(...links.map(link => link.delay)) + travel + afterglow
const idleSpan = idleRoutes.map(span)
const categorySpan = {
  ai: span(categoryRoutes.ai), frontend: span(categoryRoutes.frontend),
  backend: span(categoryRoutes.backend), languages: span(categoryRoutes.languages),
}
const nodeSpan = neighbors.map(span)

export function isSkillCategory(value: string | undefined): value is SkillCategory {
  return value !== undefined && Object.hasOwn(categoryRoutes, value)
}

export function createSkillSignals() {
  const nodes = new Float32Array(nodeCount)
  const light = new Float32Array(edges.length)
  const head = new Float32Array(edges.length)
  const strength = new Float32Array(edges.length)
  let category: SkillCategory | undefined
  let categoryAge = 0
  let node = -1
  let nodeAge = 0
  let idleAge = 0
  let struck = -1
  let strikeAge = 0

  function illuminate(links: readonly PulseLink[], age: number, base: number, peak: number, reduced: boolean) {
    for (const { edge, delay, gain, reverse } of links) {
      const { from, to } = edges[edge]!
      const baseline = base * gain
      light[edge] = Math.max(light[edge]!, baseline)
      nodes[from] = Math.max(nodes[from]!, baseline * 0.9)
      nodes[to] = Math.max(nodes[to]!, baseline * 0.9)
      if (reduced) continue

      const elapsed = age - delay
      if (elapsed < 0 || elapsed >= travel + afterglow) continue
      const phase = Math.min(1, elapsed / travel)
      const fade = 1 - Math.max(0, elapsed - travel) / afterglow
      const energy = fade * gain * peak
      const origin = reverse ? to : from
      const target = reverse ? from : to
      light[edge] = Math.max(light[edge]!, baseline + 0.3 * energy)
      nodes[origin] = Math.max(nodes[origin]!, energy * (1 - phase) * 0.82)
      nodes[target] = Math.max(nodes[target]!, energy * phase)
      if (energy <= strength[edge]!) continue
      strength[edge] = energy
      head[edge] = reverse ? 1 - phase : phase
    }
  }

  function update(delta: number, reduced: boolean, nextCategory?: SkillCategory, nextNode = -1, replay = false) {
    const time = reduced ? 0 : delta
    categoryAge = nextCategory === category ? categoryAge + time : 0
    nodeAge = nextNode === node && !replay ? nodeAge + time : 0
    category = nextCategory
    node = nextNode
    if (category || node >= 0 || struck >= 0) idleAge = 0
    else idleAge = (idleAge + time) % (idlePeriod * idleRoutes.length)

    nodes.fill(0)
    light.fill(0)
    strength.fill(0)
    head.fill(0)
    if (category) illuminate(categoryRoutes[category], categoryAge % categoryPeriod[category], 0.42, 0.75, reduced)
    else if (!reduced) {
      const idle = idleRoutes[Math.floor(idleAge / idlePeriod)]!
      illuminate(idle, idleAge % idlePeriod - idleWait, 0, 0.47, false)
    }
    if (node >= 0) {
      illuminate(neighbors[node]!, nodeAge, 0.24, 0.94, reduced)
      nodes[node] = 1
    }
    if (struck >= 0) {
      const fade = Math.max(0, 1 - strikeAge / 1.02)
      illuminate(neighbors[struck]!, strikeAge, 0.43 * fade, 0.98, reduced)
      nodes[struck] = Math.max(nodes[struck]!, 0.95 * fade)
      strikeAge += time
      if (!fade) struck = -1
    }
  }

  return {
    nodes, light, head, strength, update,
    // The scene is completely still outside the travelling signal and its
    // afterglow. A held node stays lit until the visitor moves or clicks.
    restSeconds() {
      if (struck >= 0 || (node >= 0 && nodeAge < nodeSpan[node]!)) return 0
      if (category) {
        const period = categoryPeriod[category]
        const phase = categoryAge % period
        return phase < categorySpan[category] ? 0 : period - phase
      }
      if (node >= 0) return Infinity
      const phase = idleAge % idlePeriod
      if (phase < idleWait) return idleWait - phase
      if (phase < idleWait + idleSpan[Math.floor(idleAge / idlePeriod)]!) return 0
      return idlePeriod - phase + idleWait
    },
    strike(id: number) { struck = id; strikeAge = 0 },
    reset() {
      struck = -1
      idleAge = 0
      update(0, true)
    },
  }
}
