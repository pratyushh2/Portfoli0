import { MathUtils, Vector3 } from 'three'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
import { vortexConfig } from './vortexConfig'

const tube = vortexConfig.tunnel
const { sin, cos, PI } = Math

export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Exponential depth spacing keeps the near and distant bends equally well sampled.
export function centerAt(t: number, out = new Vector3()) {
  const bend = tube.curvature * (1 - MathUtils.smoothstep(t, 0.45, 0.94))
  return out.set(
    -bend * (0.76 + 0.31 * sin(PI * t) ** 2),
    bend * (0.08 + 0.12 * sin(PI * t) * sin(3 * PI * t)),
    -tube.entrance * (tube.depth / tube.entrance) ** t,
  )
}

export function createTunnel() {
  const noise = new ImprovedNoise()
  const axis = new Vector3(1, 0, 0)
  const frames = Array.from({ length: tube.sections + 1 }, (_, i) => {
    const t = i / tube.sections
    const tangent = centerAt(t + 0.001).sub(centerAt(t - 0.001)).normalize()
    // Transport the previous axis instead of rebuilding a Frenet frame at inflections.
    axis.addScaledVector(tangent, -axis.dot(tangent)).normalize()
    const up = new Vector3().crossVectors(axis, tangent)
    const radius = tube.radius * Math.exp(-0.7 * t) * (1 - MathUtils.smoothstep(t, 0.93, 1))
    return {
      center: centerAt(t),
      right: axis.clone().multiplyScalar(radius * (1.16 + 0.07 * cos(8 * t))),
      up: up.multiplyScalar(radius * (0.82 + 0.055 * sin(11 * t))),
    }
  })

  const right = new Vector3()
  const up = new Vector3()

  // All three layers sample the same surface, with a small signed radial offset.
  return function sample(out: Vector3, t: number, angle: number, offset = 0) {
    const section = t * tube.sections
    const index = Math.min(Math.floor(section), tube.sections - 1)
    const a = frames[index]!
    const b = frames[index + 1]!
    const weight = section - index
    right.lerpVectors(a.right, b.right, weight)
    up.lerpVectors(a.up, b.up, weight)
    out.lerpVectors(a.center, b.center, weight)

    const twist = tube.twist * (0.31 * t + 0.31 * t * t + 0.38 * t ** 5)
    const drift = noise.noise(1.6 * cos(angle), 1.6 * sin(angle), 3.2 * t)
    const theta = angle + twist + 0.11 * drift + 0.065 * sin(3 * angle + 8 * t)
    const fold = 0.095 * sin(4 * angle - 4 * t) + 0.048 * sin(7 * angle + 11 * t)
    const r = 1 + offset + fold + 0.14 * drift
    const tilt = 0.12 * sin(8 * t - 1.4)
    return out.addScaledVector(right, r * cos(theta))
      .addScaledVector(up, r * (sin(theta) + tilt * cos(theta)))
  }
}

export type Tunnel = ReturnType<typeof createTunnel>
