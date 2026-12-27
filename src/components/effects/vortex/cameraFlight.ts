import { Vector2, type PerspectiveCamera } from 'three'
import { heroConfig } from '../../../scenes/Hero/heroConfig'
import { aboutConfig } from '../../../scenes/About/aboutConfig'
import { ramp } from '../../../scenes/Hero/heroTimeline'
import { centerAt } from './tunnel'
import { vortexConfig } from './vortexConfig'

const { exit } = heroConfig
const { tunnel } = vortexConfig

export function createFlight(camera: PerspectiveCamera, center: Vector2) {
  const home = new Vector2()
  let width = 0
  let height = 0
  let focal = 0
  let lastProgress = -1
  let lastSettle = -1
  let section = 0

  function update(progress: number, settle = 0) {
    if (progress === lastProgress && settle === lastSettle) return
    lastProgress = progress
    lastSettle = settle
    const align = ramp(progress, exit.flight, exit.light)
    const travel = ramp(progress, exit.flight, 1)
    const depth = exit.cameraDepth * travel + aboutConfig.transition.cameraAdvance * settle
    section = Math.log(Math.max(1, depth / tunnel.entrance)) / Math.log(tunnel.depth / tunnel.entrance)
    centerAt(section, camera.position).multiplyScalar(ramp(depth, 0, 2) * (1 - settle))
    camera.position.z = -depth
    center.set(home.x + (0.5 - home.x) * align, home.y + (0.5 - home.y) * align)

    // Compensate for the off-axis camera as it follows the bend. The end of
    // the tube stays registered to the shader halo at every scroll position.
    const perspective = focal / (tunnel.depth - depth)
    camera.setViewOffset(width, height,
      (0.5 - center.x) * width - camera.position.x * perspective,
      (0.5 - center.y) * height + camera.position.y * perspective, width, height)
    camera.updateMatrixWorld()
  }

  return {
    get section() { return section },
    resize(w: number, h: number, x: number, y: number, lens: number) {
      width = w
      height = h
      focal = lens
      home.set(x, y)
      lastProgress = -1
    },
    update,
  }
}
