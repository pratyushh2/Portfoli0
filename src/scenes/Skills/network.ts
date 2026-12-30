import type { SkillCategory } from '../../data/skills'
import type { SceneView } from '../scene'

export const columns = 4
export const rows = 4
export const nodeCount = columns * rows

// Column-major IDs match the anchor order used by the chapter transitions.
const glass = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1]
export const technologyNodes = {
  ai: [1, 6, 10, 15],
  frontend: [3, 7, 11, 14],
  backend: [0, 4, 8, 12],
  languages: [2, 5, 9, 13, 0, 6, 14],
} as const satisfies Record<SkillCategory, readonly number[]>

export const edges = Array.from({ length: (columns - 1) * rows * rows }, (_, id) => ({
  from: Math.floor(id / rows),
  to: (Math.floor(id / (rows * rows)) + 1) * rows + id % rows,
}))

export function edgeBetween(from: number, to: number) {
  return from * rows + to % rows
}

export function skillRegion(view: SceneView) {
  const { width, height, mobile } = view
  const left = mobile ? 0.055 : 0.467
  const right = mobile ? 0.945 : 0.915
  const top = mobile ? view.visualTop : 0.28
  const bottom = mobile ? view.visualBottom : 0.788
  // Use reference proportions in pixels, then fit the whole grid to its region.
  const scale = Math.max(0, Math.min((right - left) * width / 724,
    (bottom - top) * height / 460, 1.75))
  const centerX = (left + right) / 2
  const centerY = (top + bottom) / 2
  return { centerX, centerY, scale }
}

export function layoutSkills(view: SceneView, anchors: Float32Array, nodeStyle: Float32Array) {
  const { width, height } = view
  const { centerX, centerY, scale } = skillRegion(view)
  const spanX = 625.5
  const spanY = 360
  for (let id = 0; id < nodeCount; id++) {
    const column = Math.floor(id / rows)
    const row = id % rows
    const x = (column * 208.5 - spanX / 2) * scale
    const y = (row * 92 + column * 28 - spanY / 2 - 8) * scale
    anchors.set([centerX + x / width, centerY + y / height, 4.9 + column * 0.27 + (3 - row) * 0.43], id * 3)
    nodeStyle.set([(37.5 + (column - row) * 0.38) * scale, glass[id]!], id * 2)
  }
}

export function pickSkillNode(view: SceneView, anchors: Float32Array, nodeStyle: Float32Array, x: number, y: number) {
  let best = Infinity
  let picked = -1
  for (let id = 0; id < nodeCount; id++) {
    const dx = (x - anchors[id * 3]!) * view.width
    const dy = (y - anchors[id * 3 + 1]!) * view.height
    const radius = nodeStyle[id * 2]!
    if (!radius) continue
    const distance = Math.hypot(dx, dy) / (radius + Math.min(4, radius * 0.3))
    if (distance > 1 || distance >= best) continue
    best = distance
    picked = id
  }
  return picked
}
