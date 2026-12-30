import type { SkillCategory } from '../../data/skills'
import { edges, nodeCount, rows, technologyNodes } from './network'

// All poses use the same 724 × 460 design space as the handoff grid.
// Sizes are half extents. Hidden instances fold into the nearest visible part.
type Part = readonly [
  x: number, y: number, depth: number, sizeX: number, sizeY: number, sizeZ: number, glass: number,
]

const vectors = [
  [-283, -140, 6.2], [-280, 35, 5.3], [-186, 171, 5.8], [-224, -45, 5.9],
  [-116, -85, 5.8], [-58, 108, 6.2], [-104.25, 24, 5.7], [-40, -178, 6.6],
  [84, -139, 6.5], [44, -37, 6.2], [79, 66, 5.7], [112, 177, 6.3],
  [240, -156, 6.2], [274, 166, 5.7], [211, -49, 5.9], [247, 59, 5.8],
] as const

// Sparse directed nearest neighbours in the next layer, including the two
// retrieval paths. Depth is in camera units, scaled here to design pixels.
export const retrievalEdges = new Uint8Array(edges.length)
for (let from = 0; from < nodeCount - rows; from++) {
  const [x, y, z] = vectors[from]!
  const first = from * rows
  const distance = (edge: number) => {
    const [u, v, w] = vectors[edges[edge]!.to]!
    return (x - u) ** 2 + (y - v) ** 2 + ((z - w) * 82) ** 2
  }
  const matches = [first, first + 1, first + 2, first + 3].sort((a, b) => distance(a) - distance(b))
  retrievalEdges[matches[0]!] = 1
  retrievalEdges[matches[1]!] = 1
}

function parts(category: SkillCategory, visible: readonly Part[]) {
  const ids: readonly number[] = technologyNodes[category]
  return Array.from({ length: nodeCount }, (_, id): Part => {
    const index = ids.indexOf(id)
    if (index !== -1) return visible[index]!
    const [x, y, depth, , , , glass] = visible[Math.floor(id / rows)]!
    return [x, y, depth, 0, 0, 0, glass]
  })
}

const targets: readonly number[] = technologyNodes.ai
export const skillForms = {
  ai: vectors.map(([x, y, z], id): Part => {
    const radius = targets.includes(id) ? 24 : 10 + (id * 7 % 8)
    return [x, y, z, radius, radius, radius, id % 3 === 0 ? 0.85 : 0.12]
  }),
  // Three staggered interface layers, with a separate control on the front face.
  frontend: parts('frontend', [
    [108, -71, 6.65, 172, 106, 4, 0.98],
    [0, 0, 6.12, 172, 106, 4, 0.86],
    [-108, 71, 5.57, 172, 106, 4, 0.52],
    [-77, 109, 5.38, 92, 12, 5, 0.16],
  ]),
  backend: parts('backend', [
    [0, -142, 6.25, 155, 28, 112, 0.54],
    [0, -47, 6.05, 155, 28, 112, 0.06],
    [0, 48, 5.85, 155, 28, 112, 0.91],
    [0, 143, 5.65, 155, 28, 112, 0.16],
  ]),
  languages: parts('languages', [
    [-148, -65, 6.28, 48, 48, 48, 0.07],
    [0, -139, 6.64, 48, 48, 48, 0.72],
    [147, -65, 6.18, 48, 48, 48, 0.39],
    [0, 2, 5.52, 48, 48, 48, 0.01],
    [-148, 68, 6.05, 48, 48, 48, 0.85],
    [148, 68, 5.91, 48, 48, 48, 0.08],
    [0, 139, 5.43, 48, 48, 48, 0.67],
  ]),
} satisfies Record<SkillCategory, readonly Part[]>

export const formNames = ['ai', 'frontend', 'backend', 'languages'] as const
const duration = 0.4

// Retarget from the visible pose, including when the user moves across rows
// faster than one transition. The remainder of the weights is the resting grid.
export function createSkillMorph() {
  const weights = { ai: 0, frontend: 0, backend: 0, languages: 0 }
  const source = { ...weights }
  let target: SkillCategory | undefined
  let progress = 1
  function update(category: SkillCategory | undefined, delta: number, immediate: boolean, exit: number) {
    if (target !== category) {
      target = category
      for (const key of formNames) source[key] = weights[key]
      progress = 0
    }
    if (progress === 1) return false
    progress = immediate ? 1 : Math.min(1, Math.max(progress + delta / duration, exit * 3))
    const t = progress * progress * (3 - 2 * progress)
    for (const key of formNames) weights[key] = source[key] * (1 - t) + (key === target ? t : 0)
    return true
  }
  return { weights, update, get changing() { return progress < 1 } }
}
