import { MathUtils, SplineCurve, Vector2 } from 'three'
import { seededRandom } from '../../components/effects/vortex/tunnel'
import { presets } from '../../components/effects/vortex/vortexConfig'
import { ramp } from '../journey'
import type { SceneView } from '../scene'

export const contactBudget = {
  high: { count: presets.high.contact, size: 1, alpha: 1 },
  medium: { count: presets.medium.contact, size: 1.1, alpha: 1.18 },
  low: { count: presets.low.contact, size: 1.24, alpha: 1.32 },
} as const

export const curveSamples = 64

export function contactCount(quality: SceneView['quality'], exit: number) {
  return Math.round(contactBudget[quality].count * (1 - ramp(exit, 0.19, 0.68)))
}

const desktopPath = [
  [-0.14, 0.8], [-0.03, 0.756], [0.15, 0.734], [0.36, 0.796], [0.56, 0.877],
  [0.71, 0.887], [0.84, 0.807], [0.951, 0.646], [1.001, 0.464],
  [0.997, 0.31], [0.968, 0.166], [1.014, -0.135],
]

export function waveWidth(view: SceneView) {
  return Math.min(view.height * 0.103, view.width * (view.mobile ? 0.158 : 0.12))
}

export function sampleCurve(view: SceneView) {
  const base = Math.min(0.82, Math.max(0.74, view.visualTop + 0.13))
  const path = view.mobile ? [
    [-0.19, base + 0.041], [0.04, base], [0.23, base + 0.02], [0.47, base + 0.10],
    [0.67, base + 0.135], [0.82, base + 0.09], [0.95, base - 0.02],
    [1.018, base - 0.18], [1.058, base - 0.37], [1.09, base - 0.57], [1.15, -0.13],
  ] : desktopPath
  const curve = new SplineCurve(path.map(([x, y]) => new Vector2(x! * view.width, y! * view.height)))
  curve.arcLengthDivisions = 240
  const points = new Float32Array(curveSamples * 2)
  const point = new Vector2()
  for (let i = 0; i < curveSamples; i++) {
    curve.getPointAt(i / (curveSamples - 1), point).toArray(points, i * 2)
  }
  return points
}

// Mirrors the resting vertex position, so the coordinator can morph from the
// same ribbon even with motion off or at a different draw range.
export function restingPoint(out: Vector2, curve: Float32Array, width: number,
  travel: number, cross: number, phase: number) {
  const index = travel * (curveSamples - 1)
  const i = Math.min(curveSamples - 2, Math.floor(index))
  const t = index - i
  const previous = Math.max(0, i - 1) * 2
  const current = i * 2
  const next = current + 2
  const following = Math.min(curveSamples - 1, i + 2) * 2
  const dx = MathUtils.lerp(curve[next]! - curve[previous]!, curve[following]! - curve[current]!, t)
  const dy = MathUtils.lerp(curve[next + 1]! - curve[previous + 1]!, curve[following + 1]! - curve[current + 1]!, t)
  const band = 0.51 + 0.56 * (1 - MathUtils.smoothstep(travel, 0.05, 0.56))
    + 0.32 * MathUtils.smoothstep(travel, 0.78, 0.98)
  const fold = 0.104 * Math.sin(phase + 12 * travel) + 0.034 * Math.sin(2 * phase - 21 * travel)
  const offset = width * (cross * band + fold) / Math.hypot(dx, dy)
  return out.set(
    MathUtils.lerp(curve[current]!, curve[next]!, t) + dy * offset,
    MathUtils.lerp(curve[current + 1]!, curve[next + 1]!, t) - dx * offset,
  )
}

export function nearestWave(curve: Float32Array, x: number, y: number) {
  let distanceSquared = Infinity
  let travel = 0
  for (let i = 0; i < curveSamples - 1; i++) {
    const offset = i * 2
    const vx = curve[offset + 2]! - curve[offset]!
    const vy = curve[offset + 3]! - curve[offset + 1]!
    const px = x - curve[offset]!
    const py = y - curve[offset + 1]!
    const lane = MathUtils.clamp((px * vx + py * vy) / (vx * vx + vy * vy), 0, 1)
    const candidate = (px - vx * lane) ** 2 + (py - vy * lane) ** 2
    if (candidate < distanceSquared) {
      distanceSquared = candidate
      travel = (i + lane) / (curveSamples - 1)
    }
  }
  return { travel, distance: Math.sqrt(distanceSquared) }
}

export function makeGrains() {
  const random = seededRandom(87013)
  const count = contactBudget.high.count
  const coordinates = new Float32Array(count * 4)
  const finish = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const offset = i * 4
    const travel = random()
    const sheet = random()
    const accent = random() < 0.00055
    const sample = (random() + random() + random() - 1.5) / 1.25
    const loose = sheet < 0.15
    const close = loose && random() < 0.42
    const aligned = sheet > 0.42
    const cross = loose ? sample * 1.98 : aligned
      ? Math.round(sample * 20) / 20 + (random() - 0.5) * 0.014 : sample
    const phase = aligned ? Math.round(cross * 20) * 0.42 : cross * 8.4
    const depth = close ? 2.1 + random() * 1.35 : 3.55 + random() * 2.25
    const size = accent ? 4.6 + random() * 2.3 : close
      ? 3.4 + random() ** 2 * 5.1 : 1.45 + random() ** 2.6 * 2.7
    coordinates[offset] = travel
    coordinates[offset + 1] = cross
    coordinates[offset + 2] = phase
    coordinates[offset + 3] = depth
    finish[offset] = size
    finish[offset + 1] = random()
    finish[offset + 2] = loose ? 0.43 + random() * 0.42 : 0.55 + random() * 0.45
    finish[offset + 3] = Number(accent)
  }
  return { coordinates, finish }
}
