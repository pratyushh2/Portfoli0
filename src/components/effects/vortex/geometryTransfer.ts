import { BufferAttribute, BufferGeometry, DataTexture, FloatType, RGBAFormat } from 'three'
import type { createVortexGeometry } from './createVortexGeometry'

export type VortexGeometry = ReturnType<typeof createVortexGeometry>

// Transfer typed array ownership. Three objects and all WebGL resources stay
// on their own thread, and no per-frame messages are needed.
export function packGeometry(geometry: VortexGeometry) {
  const buffers: ArrayBuffer[] = []
  function pack(source: BufferGeometry) {
    const attributes = Object.entries(source.attributes).map(([name, attribute]) => {
      buffers.push(attribute.array.buffer as ArrayBuffer)
      return { name, array: attribute.array, size: attribute.itemSize }
    })
    const index = source.index?.array
    if (index) buffers.push(index.buffer as ArrayBuffer)
    return { attributes, index }
  }
  const { data, width, height } = geometry.paths.image
  if (!(data instanceof Float32Array)) throw new Error('Missing vortex path data')
  buffers.push(data.buffer as ArrayBuffer)
  const payload = {
    data, width, height,
    surface: pack(geometry.surface), lines: pack(geometry.lines),
    grains: pack(geometry.grains), foreground: pack(geometry.foreground),
  }
  return { payload, buffers }
}

export type GeometryPayload = ReturnType<typeof packGeometry>['payload']

export function unpackGeometry(payload: GeometryPayload): VortexGeometry {
  function unpack(source: GeometryPayload['surface']) {
    const geometry = new BufferGeometry()
    for (const { name, array, size } of source.attributes) {
      geometry.setAttribute(name, new BufferAttribute(array, size))
    }
    if (source.index) geometry.setIndex(new BufferAttribute(source.index, 1))
    return geometry
  }
  const paths = new DataTexture(payload.data, payload.width, payload.height, RGBAFormat, FloatType)
  paths.needsUpdate = true
  return {
    paths, surface: unpack(payload.surface), lines: unpack(payload.lines),
    grains: unpack(payload.grains), foreground: unpack(payload.foreground),
  }
}

