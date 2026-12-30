import { Box3, Euler, Matrix4, Ray, Vector3, type InstancedMesh } from 'three'
import type { SkillCategory } from '../../data/skills'
import { screenPoint, type SceneView } from '../scene'
import { createSkillMorph, formNames, skillForms } from './forms'
import { nodeCount, pickSkillNode, skillRegion } from './network'

// Reuse the 16 handoff IDs without ever changing the public network anchors.
// Only a resize or a changing category pose needs an instance-matrix upload.
export function createSkillPose(mesh: InstancedMesh, anchors: Float32Array, styles: Float32Array, shape: Vector3) {
  const morph = createSkillMorph()
  const weights = morph.weights
  const points = Array.from({ length: nodeCount }, () => new Vector3())
  const projected = new Float32Array(anchors.length)
  const surface = new Float32Array(styles.length)
  const orientation = new Euler()
  const scale = new Vector3()
  const matrix = new Matrix4()
  const inverse = new Matrix4()
  const ray = new Ray()
  const hit = new Vector3()
  const bounds = new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1))
  let region: ReturnType<typeof skillRegion>

  function apply(view: SceneView) {
    const { centerX, centerY, scale: unit } = region
    const { ai, frontend, backend, languages } = weights
    const solid = frontend + backend + languages
    const rest = Math.max(0, 1 - ai - solid)
    shape.set(frontend, backend, languages)
    orientation.set(0.14 * frontend + 0.34 * backend + 0.44 * languages,
      -0.31 * frontend + 0.74 * languages, -0.045 * frontend, 'XYZ')
    for (let id = 0; id < nodeCount; id++) {
      let x = anchors[id * 3]! * rest
      let y = anchors[id * 3 + 1]! * rest
      let depth = anchors[id * 3 + 2]! * rest
      let glass = styles[id * 2 + 1]! * rest
      scale.setScalar(styles[id * 2]! * rest)
      for (const key of formNames) {
        const weight = weights[key]
        if (!weight) continue
        const part = skillForms[key][id]!
        x += (centerX + part[0] * unit / view.width) * weight
        y += (centerY + part[1] * unit / view.height) * weight
        depth += part[2] * weight
        scale.x += part[3] * unit * weight
        scale.y += part[4] * unit * weight
        scale.z += part[5] * unit * weight
        glass += part[6] * weight
      }
      projected[id * 3] = x
      projected[id * 3 + 1] = y
      projected[id * 3 + 2] = depth
      surface[id * 2] = scale.x
      surface[id * 2 + 1] = glass
      const point = screenPoint(points[id]!, x, y, depth, view)
      matrix.makeRotationFromEuler(orientation).scale(scale.multiplyScalar(depth / view.focal))
      // Keep off-axis forms facing the illustration region on wide screens.
      const m = matrix.elements
      for (let axis = 0; axis < 12; axis += 4) {
        const offset = solid * m[axis + 2]! / depth
        m[axis] = m[axis]! - point.x * offset
        m[axis + 1] = m[axis + 1]! - point.y * offset
      }
      mesh.setMatrixAt(id, matrix.setPosition(point))
    }
    mesh.instanceMatrix.needsUpdate = true
  }

  function pick(view: SceneView, x: number, y: number) {
    if (shape.x + shape.y + shape.z < 0.5) return pickSkillNode(view, projected, surface, x, y)
    let picked = -1
    let nearest = Infinity
    for (let id = 0; id < nodeCount; id++) {
      if (surface[id * 2]! < 1) continue
      mesh.getMatrixAt(id, matrix)
      ray.origin.set(0, 0, 0)
      ray.direction.set((x - 0.5) * view.width, (0.5 - y) * view.height, -view.focal).normalize()
      ray.applyMatrix4(inverse.copy(matrix).invert())
      if (!ray.intersectBox(bounds, hit)) continue
      if (shape.y > 0.5 && hit.x * hit.x + hit.z * hit.z > 1) {
        // The nearest box face may be outside the rounded storage shell.
        const { origin: o, direction: d } = ray
        const a = d.x * d.x + d.z * d.z
        const b = o.x * d.x + o.z * d.z
        const discriminant = b * b - a * (o.x * o.x + o.z * o.z - 1)
        if (a < 1e-9 || discriminant < 0) continue
        ray.at((-b - Math.sqrt(discriminant)) / a, hit)
        if (Math.abs(hit.y) > 1) continue
      }
      const depth = -hit.applyMatrix4(matrix).z
      if (depth >= nearest) continue
      nearest = depth
      picked = id
    }
    return picked
  }

  return {
    shape, points, surface, weights, pick,
    get changing() { return morph.changing },
    resize(view: SceneView) {
      region = skillRegion(view)
      apply(view)
    },
    update(view: SceneView, category: SkillCategory | undefined, delta: number, reduced: boolean, exit: number) {
      if (!morph.update(category, delta, reduced, exit)) return false
      apply(view)
      return true
    },
  }
}
