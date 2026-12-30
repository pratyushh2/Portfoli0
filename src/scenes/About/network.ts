import { Vector3 } from 'three'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import { aboutConfig } from './aboutConfig'

const config = aboutConfig.network

// Top and bottom anchors for the diagonal planes in the desktop composition.
const planes = [
  [0.550, 0.123, 0.413, 0.716],
  [0.607, 0.173, 0.505, 0.845],
  [0.681, 0.257, 0.576, 0.778],
  [0.733, 0.151, 0.658, 0.827],
  [0.806, 0.209, 0.749, 0.746],
  [0.904, 0.256, 0.858, 0.644],
  [1.005, 0.261, 0.952, 0.568],
] as const

export function createGraph(mobile: boolean) {
  const counts = mobile ? config.mobile : config.topology
  const random = seededRandom(config.seed)
  const nodes = counts.flatMap((count, layer) =>
    Array.from({ length: count }, (_, index) => ({
      layer, index, lane: index / (count - 1),
      position: new Vector3(), radius: 0, jitter: random() - 0.5,
      glass: layer === 1 ? index % 2 === 0 : layer !== 0 && random() < 0.27,
      inputs: [] as number[], outputs: [] as number[],
    })))
  const columns = counts.map(() => [] as number[])
  nodes.forEach((node, i) => columns[node.layer]!.push(i))
  const edges: { from: number, to: number }[] = []
  const connect = (from: number, to: number) => {
    const edge = edges.push({ from, to }) - 1
    nodes[from]!.outputs.push(edge)
    nodes[to]!.inputs.push(edge)
  }
  for (let layer = 1; layer < counts.length; layer++) {
    const previous = columns[layer - 1]!
    const current = columns[layer]!
    for (const from of previous) {
      const candidates = current.map(to => ({
        to, score: Math.abs(nodes[from]!.lane - nodes[to]!.lane) + 0.27 * random(),
      }))
      candidates.sort((a, b) => a.score - b.score)
      const limit = mobile ? config.mobileNeighbors : config.neighbors
      for (const { to } of candidates.slice(0, limit)) connect(from, to)
    }
    // A random fan must never leave an unreachable output.
    for (const to of current) {
      if (!nodes[to]!.inputs.length) connect(previous[Math.round(nodes[to]!.lane * (previous.length - 1))]!, to)
    }
  }
  return { nodes, edges, columns, mobile }
}

export type Graph = ReturnType<typeof createGraph>

export function layoutGraph(graph: Graph, width: number, height: number, focal: number,
  copyRight: number, copyBottom: number) {
  const { mobile, columns } = graph
  const top = copyBottom + 0.025
  const free = 0.905 - top
  const left = Math.max(0, copyRight + Math.max(0.03, 0.048 * height / width) - planes[0][2])
  for (const node of graph.nodes) {
    const { lane, layer, jitter, position } = node
    const t = layer / (columns.length - 1)
    const depth = config.nearDepth + (config.farDepth - config.nearDepth) * t ** 1.45 + jitter * 0.34
    const plane = planes[Math.round(t * (planes.length - 1))]!
    let x = plane[0] + lane * (plane[2] - plane[0]) + left * (1 - t)
    let y = plane[1] + lane * (plane[3] - plane[1])
    let radius = config.radius * Math.min(width * 0.78, height) * (0.91 + 0.46 * jitter + (node.glass ? 0.14 : 0))
    if (mobile) {
      x = 0.135 + t * 0.755 + (0.5 - lane) * 0.125
      y = top + free * (0.14 + lane * 0.72 + Math.sin(t * 6) * 0.075)
      radius = Math.min(0.038 * width, Math.max(3, free * height * 0.084)) * (0.93 + jitter * 0.28)
    }
    x += jitter * 0.022
    y += jitter * 0.032
    // Unproject onto independent depths. Perspective naturally scales distant
    // spheres and changes the projected spacing as the camera moves.
    position.set((x - 0.5) * width / focal, (0.5 - y) * height / focal, -1).multiplyScalar(depth)
    node.radius = radius * config.nearDepth / focal * (mobile ? 1 + 0.86 * t : 1 + 0.15 * t)
  }
}

