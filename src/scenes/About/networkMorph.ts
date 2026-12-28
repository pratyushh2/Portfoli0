import { Vector3 } from 'three'
import { screenPoint, type SceneView } from '../scene'
import type { Graph } from './network'

// Assign each structured neuron to a distinct nearby About neuron. Surplus
// neurons converge on their closest destination and contract into it. Keep
// the graph's original positions intact so reverse scrolling is lossless.
export function matchNeurons(graph: Graph, view: SceneView, anchors: Float32Array, style: Float32Array) {
  const { width, height, focal } = view
  const pairs = graph.nodes.map(({ position }) => ({
    x: position.x * focal / -position.z,
    y: -position.y * focal / -position.z,
    target: -1, distance: Infinity, matched: false,
    position: new Vector3(), radius: 0, glass: 0,
  }))
  for (let j = 0; j < anchors.length / 3; j++) {
    const x = (anchors[j * 3]! - 0.5) * width
    const y = (anchors[j * 3 + 1]! - 0.5) * height
    let best = Infinity
    let candidate: typeof pairs[number] | undefined
    for (const pair of pairs) {
      if (pair.matched) continue
      const distance = (x - pair.x) ** 2 + (y - pair.y) ** 2
      if (distance < pair.distance) {
        pair.distance = distance
        pair.target = j
      }
      if (distance < best) {
        best = distance
        candidate = pair
      }
    }
    if (candidate) {
      candidate.target = j
      candidate.matched = true
    }
  }
  for (const pair of pairs) {
    const j = pair.target
    const depth = anchors[j * 3 + 2]!
    screenPoint(pair.position, anchors[j * 3]!, anchors[j * 3 + 1]!, depth, view)
    pair.radius = pair.matched ? style[j * 2]! * depth / focal : 0.00001
    pair.glass = style[j * 2 + 1]!
  }
  return pairs
}

