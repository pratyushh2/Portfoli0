import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { createStreamlines, indicesPerStrand, sampleStrand, type Strand } from './createStreamlines'
import type { FlowPaths } from './flowPaths'
import { createTunnel, seededRandom, type Tunnel } from './tunnel'
import { vortexConfig as config, type Quality } from './vortexConfig'

function createSurface(sample: Tunnel) {
  const { sections, sides, folds } = config.tunnel
  const vertices = (sections + 1) * (sides + 1)
  const positions = new Float32Array(vertices * 3)
  const flow = new Float32Array(vertices * 3)
  const indices = new Uint32Array(sections * sides * 6)
  const point = new Vector3()
  let cursor = 0
  for (let i = 0; i <= sides; i++) {
    const angle = i / sides * Math.PI * 2
    let crest = 0
    for (const fold of folds) {
      // Circular distance keeps the shading continuous across the UV seam.
      crest = Math.max(crest, Math.exp(110 * (Math.cos(angle - fold) - 1)))
    }
    for (let j = 0; j <= sections; j++) {
      const t = j / sections
      const k = i * (sections + 1) + j
      sample(point, t, angle).toArray(positions, k * 3)
      flow[k * 3] = t
      flow[k * 3 + 1] = angle
      flow[k * 3 + 2] = crest
      if (i < sides && j < sections) {
        const next = k + sections + 1
        indices[cursor++] = k
        indices[cursor++] = next
        indices[cursor++] = k + 1
        indices[cursor++] = next
        indices[cursor++] = next + 1
        indices[cursor++] = k + 1
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aFlow', new BufferAttribute(flow, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}

function createGrains(sample: Tunnel, strands: Strand[], paths: FlowPaths, count: number, near: boolean) {
  const random = seededRandom(config.seed + (near ? 2 : 1))
  // Keep the original random sequence for positions and appearance intact.
  const motionRandom = seededRandom(config.seed + (near ? 4 : 3))
  const { motion } = config
  const { min, max } = motion.traversalSeconds
  const positions = new Float32Array(count * 3)
  const grains = new Float32Array(count * 4)
  const flow = new Float32Array(count * 3)
  const travel = new Float32Array(count * 3)
  const offsets = new Float32Array(count * 3)
  const point = new Vector3()
  const { aligned, scatter } = config.density

  for (let i = 0; i < count; i++) {
    const row = Math.floor(random() * strands.length)
    const strand = strands[row]!
    // Bias toward the entrance to balance perspective compression in the throat.
    const t = near ? 0.11 + random() * 0.24 : 0.04 + 0.9 * (1 - Math.sqrt(random()))
    const band = random()
    const spread = near ? 0.16 : band < aligned ? 0.002 : band < 1 - scatter ? 0.043 : 0.2
    const angle = (random() - random()) * spread
    const lift = (random() - random()) * spread * 0.85 - (near ? 0.18 : 0)
    sampleStrand(sample, point, strand, t, angle, lift).toArray(positions, 3 * i)
    flow[3 * i] = t
    flow[3 * i + 1] = strand.angle + angle
    flow[3 * i + 2] = random()

    paths.offsetAt(offsets, 3 * i, point, row, t)
    const group = motionRandom()
    const background = !near && group < motion.backgroundFraction
    const flyby = near && group < motion.flybyFraction
    const duration = near
      ? motion.foregroundSeconds * (0.8 + 0.4 * motionRandom())
      : min + (max - min) * motionRandom()
    // Strand row, cycles per second, layer (-1 far, 0 main, 1 near, 2 flyby).
    travel[3 * i] = row
    travel[3 * i + 1] = (background ? motion.backgroundSpeed : 1) / duration
    travel[3 * i + 2] = background ? -1 : flyby ? 2 : near ? 1 : 0

    const glint = random() ** 3
    const size = near ? 0.4 + 1.7 * glint : 0.48 + random() * 0.67 + glint
    grains[4 * i] = size * (near ? config.size.foreground : config.size.grain)
    grains[4 * i + 1] = 0.32 + random() * 0.48 + 0.35 * glint
    grains[4 * i + 2] = glint
    grains[4 * i + 3] = near ? 0.55 + random() * 0.45 : 0
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aGrain', new BufferAttribute(grains, 4))
  geometry.setAttribute('aFlow', new BufferAttribute(flow, 3))
  geometry.setAttribute('aTravel', new BufferAttribute(travel, 3))
  geometry.setAttribute('aOffset', new BufferAttribute(offsets, 3))
  if (!near) {
    // Progressive draw ranges. Within each small seeded batch prefer a few
    // brighter grains, retaining faint depth cues and the same tunnel folds.
    const indices = count < 65536 ? new Uint16Array(count) : new Uint32Array(count)
    for (let i = 0; i < count; i++) indices[i] = i
    const rank = (i: number) => grains[4 * i]! * grains[4 * i + 1]! + flow[3 * i + 2]!
    const stride = Math.floor(count / 4)
    for (let i = 0; i < stride; i++) {
      const j = i + stride * 3
      if (rank(j) > rank(i)) {
        indices[i] = j
        indices[j] = i
      }
    }
    geometry.setIndex(new BufferAttribute(indices, 1))
  }
  return geometry
}

export function selectDrawRanges(geometry: ReturnType<typeof createVortexGeometry>, quality: Quality) {
  geometry.grains.setDrawRange(0, quality.particles)
  geometry.foreground.setDrawRange(0, quality.foreground)
  geometry.lines.setDrawRange(0, quality.strands * indicesPerStrand)
}

function cacheRadial(geometry: BufferGeometry, paths: FlowPaths) {
  const { data, width } = paths
  const axisStart = data.length - 4 * width
  const positions = geometry.getAttribute('position')
  const flow = geometry.getAttribute('aFlow')
  const radial = new Float32Array(positions.count * 3)
  for (let i = 0; i < positions.count; i++) {
    const section = Math.round(flow.getX(i) * (width - 1))
    const k = axisStart + 4 * section
    const x = positions.getX(i) - data[k]!
    const y = positions.getY(i) - data[k + 1]!
    radial[3 * i] = x
    radial[3 * i + 1] = y
    radial[3 * i + 2] = Math.atan2(y, x + 0.00001)
  }
  geometry.setAttribute('aRadial', new BufferAttribute(radial, 3))
}

export function createVortexGeometry(quality: Quality) {
  const sample = createTunnel()
  const { geometry, strands, paths } = createStreamlines(sample, quality.strands)
  const surface = createSurface(sample)
  cacheRadial(surface, paths)
  cacheRadial(geometry, paths)
  return {
    paths: paths.texture,
    surface,
    lines: geometry,
    grains: createGrains(sample, strands, paths, quality.particles, false),
    foreground: createGrains(sample, strands, paths, quality.foreground, true),
  }
}
