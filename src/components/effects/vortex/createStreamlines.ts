import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from 'three'
import { createFlowPaths } from './flowPaths'
import { seededRandom, type Tunnel } from './tunnel'
import { vortexConfig as config } from './vortexConfig'

// Positions before t=0.12 still feed the path texture, but their lines
// always have zero opacity. Do not submit these segments.
const first = Math.floor(config.tunnel.sections * 0.12)
export const indicesPerStrand = 2 * (config.tunnel.sections - first)

export type Strand = {
  outer: boolean
  angle: number
  offset: number
  phase: number
  strength: number
}

export function sampleStrand(
  sample: Tunnel, out: Vector3, strand: Strand, t: number, spread = 0, lift = 0,
) {
  let angle = strand.angle + 0.011 * Math.sin(strand.phase + 12 * t)
  let offset = strand.offset + 0.012 * Math.cos(strand.phase - 9 * t)
  // A wider sheet runs across the lower lip, banks up the right wall and rejoins
  // the throat. Vary the bank depth so the sheet fans out over the inner folds.
  if (strand.outer) {
    const depth = t + 0.012 * Math.sin(strand.phase)
    const bank = MathUtils.smoothstep(depth, 0.285, 0.49)
    angle += 2.35 * bank - 0.16 * MathUtils.smoothstep(depth, 0.17, 0.29)
    offset += (0.6 * bank + 0.47 * MathUtils.smoothstep(depth, 0.35, 0.44)
      - 0.1 * MathUtils.smoothstep(depth, 0.23, 0.32)) * (1 - MathUtils.smoothstep(t, 0.51, 0.8))
  }
  return sample(out, t, angle + spread, offset + lift)
}

export function createStreamlines(sample: Tunnel, count: number) {
  const random = seededRandom(config.seed)
  const { sections, folds } = config.tunnel
  const strands: Strand[] = []
  const vertices = count * (sections + 1)
  const positions = new Float32Array(vertices * 3)
  const flow = new Float32Array(vertices * 3)
  const indices = vertices < 65536 ? new Uint16Array(count * indicesPerStrand)
    : new Uint32Array(count * indicesPerStrand)
  const point = new Vector3()
  let segment = 0

  for (let i = 0; i < count; i++) {
    const outer = random() < config.density.outer
    const clustered = outer || random() < config.density.clustered
    const fold = outer ? -2.8 : folds[Math.floor(random() * folds.length)]!
    const strand = {
      outer,
      angle: clustered ? fold + (random() - random()) * (outer ? 0.25 : 0.13) : random() * Math.PI * 2,
      offset: (random() - random()) * (clustered ? 0.055 : 0.135),
      phase: random() * Math.PI * 2,
      strength: 0.25 + random() ** 2 * (clustered ? 1.15 : 0.8),
    }
    strands.push(strand)
    for (let j = 0; j <= sections; j++) {
      const t = j / sections
      const k = i * (sections + 1) + j
      sampleStrand(sample, point, strand, t).toArray(positions, k * 3)
      flow[k * 3] = t
      flow[k * 3 + 1] = strand.phase
      flow[k * 3 + 2] = strand.strength
      if (j > first) {
        indices[segment++] = k - 1
        indices[segment++] = k
      }
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aFlow', new BufferAttribute(flow, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return { geometry, strands, paths: createFlowPaths(positions, count) }
}
