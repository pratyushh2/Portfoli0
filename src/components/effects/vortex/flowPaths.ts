import { DataTexture, FloatType, RGBAFormat, Vector3 } from 'three'
import { centerAt } from './tunnel'
import { vortexConfig } from './vortexConfig'

// WebGL2 vertex lookup table. Each row stores world-space XYZ samples from
// one existing line buffer. The last row stores the common tunnel axis.
export function createFlowPaths(positions: Float32Array, count: number) {
  const { sections } = vortexConfig.tunnel
  const width = sections + 1
  const data = new Float32Array(4 * width * (count + 1))
  const anchor = new Vector3()
  const center = new Vector3()
  const next = new Vector3()

  for (let i = 0; i < count * width; i++) {
    anchor.fromArray(positions, i * 3).toArray(data, i * 4)
  }
  for (let i = 0; i < width; i++) {
    centerAt(i / sections).toArray(data, (count * width + i) * 4)
  }
  const texture = new DataTexture(data, width, count + 1, RGBAFormat, FloatType)
  texture.needsUpdate = true

  function read(out: Vector3, row: number, t: number) {
    const section = t * sections
    const i = Math.min(sections - 1, Math.floor(section))
    const index = (row * width + i) * 4
    out.fromArray(data, index).lerp(next.fromArray(data, index + 4), section - i)
  }

  // Resolve each seeded point in the radial/tangential basis of its strand.
  // Carrying these coefficients down the path preserves its original scatter
  // while letting the cross section shrink and twist around the curved axis.
  function offsetAt(out: Float32Array, index: number, point: Vector3, row: number, t: number) {
    read(anchor, row, t)
    read(center, count, t)
    const x = anchor.x - center.x
    const y = anchor.y - center.y
    const dx = point.x - anchor.x
    const dy = point.y - anchor.y
    const lengthSq = Math.max(x * x + y * y, 1e-8)
    out[index] = (dx * x + dy * y) / lengthSq
    out[index + 1] = (dy * x - dx * y) / lengthSq
    out[index + 2] = point.z - anchor.z
  }

  return { texture, data, width, offsetAt }
}

export type FlowPaths = ReturnType<typeof createFlowPaths>
