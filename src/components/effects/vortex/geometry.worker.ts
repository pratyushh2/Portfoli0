import { createVortexGeometry } from './createVortexGeometry'
import { packGeometry } from './geometryTransfer'
import type { Quality } from './vortexConfig'

self.onmessage = (event: MessageEvent<Quality>) => {
  const { payload, buffers } = packGeometry(createVortexGeometry(event.data))
  self.postMessage(payload, { transfer: buffers })
}

