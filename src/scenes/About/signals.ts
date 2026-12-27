import { seededRandom } from '../../components/effects/vortex/tunnel'
import { aboutConfig } from './aboutConfig'
import type { Graph } from './network'

const { signal: config } = aboutConfig
export type Signal = 'layers' | 'path' | 'reverse' | 'guided'

export function routeThrough(graph: Graph, start: number, random: () => number) {
  // Follow actual edge IDs, including when starting at an output neuron.
  const reverse = !graph.nodes[start]!.outputs.length
  const route = [start]
  const edges: number[] = []
  let current = start
  while (true) {
    const node = graph.nodes[current]!
    const choices = reverse ? node.inputs : node.outputs
    if (!choices.length) break
    const id = choices[Math.floor(random() * choices.length)]!
    edges.push(id)
    const edge = graph.edges[id]!
    current = reverse ? edge.from : edge.to
    route.push(current)
  }
  return { route, edges, reverse }
}

export function createSignals(graph: Graph) {
  const random = seededRandom(aboutConfig.network.seed + 7)
  const inputs = graph.columns[0]!
  const randomPath = () => routeThrough(graph, inputs[Math.floor(random() * inputs.length)]!, random)
  let path = routeThrough(graph, inputs[inputs.length - 2]!, random)
  let mode: Signal | 'node' | 'auto' = 'auto'
  let age = 0
  const nodes = new Float32Array(graph.nodes.length)
  // Connection illumination, head coordinate and head brightness.
  const light = new Float32Array(graph.edges.length)
  const head = new Float32Array(graph.edges.length)
  const strength = new Float32Array(graph.edges.length)

  function send(action: Signal | number) {
    mode = typeof action === 'number' ? 'node' : action
    if (typeof action === 'number') path = routeThrough(graph, action, random)
    else if (action === 'reverse') {
      if (!path.reverse) {
        path = { route: path.route.slice().reverse(), edges: path.edges.slice().reverse(), reverse: true }
      }
    } else path = randomPath()
    age = 0
  }

  function update(delta: number, reduced: boolean) {
    const step = mode === 'guided' ? config.guidedSeconds : config.stepSeconds
    age += reduced ? 0 : delta
    const end = path.edges.length * step
    if (age > end + config.afterglow + config.restSeconds) {
      path = randomPath()
      mode = 'auto'
      age = 0
    }
    nodes.fill(0)
    light.fill(0)
    strength.fill(0)
    const tail = Math.max(0, 1 - Math.max(0, age - end) / config.afterglow)
    for (let i = 0; i < path.route.length; i++) {
      const elapsed = age - i * step
      const arrival = reduced ? 0.68 : Math.exp(-Math.abs(elapsed) * (elapsed < 0 ? 15 : 4.2))
      const glow = tail * (arrival + (elapsed > 0 ? 0.24 : 0))
      if (mode === 'layers') {
        for (const id of graph.columns[i]!) nodes[id] = glow
      } else nodes[path.route[i]!] = glow
      if (i === path.edges.length) continue
      const id = path.edges[i]!
      const local = elapsed / step
      const base = mode === 'path' || reduced ? 0.9 : 0.21
      light[id] = tail * (base + (1 - base) * Math.max(0, Math.min(1, local + 0.35)) * 0.86)
      head[id] = path.reverse ? 1 - local : local
      strength[id] = reduced ? 0 : tail * Math.min(1, Math.max(0, (local + 0.3) * 4),
        Math.max(0, (1.3 - local) * 4))
    }
  }

  return { update, send, nodes, light, head, strength }
}

