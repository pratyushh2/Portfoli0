import { Scene, MathUtils } from 'three'
import type { ChapterScene, SceneContext, SceneFrame, SceneView } from '../scene'
import { createReports } from './reports'
import { createWaveform, waveCapacity } from './waveform'

// One reversible playhead drives both render layers, even under rapid input.
export function projectShift(value: number, synaps: boolean, delta: number, reduced: boolean) {
  if (reduced) return Number(synaps)
  return MathUtils.clamp(value + (synaps ? 1 : -1) * delta / 0.72, 0, 1)
}

export function createProjectsScene({ root, stage, requestFrame }: SceneContext): ChapterScene {
  const scene = new Scene()
  const reports = createReports(scene, root)
  const wave = createWaveform(scene)
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-report]')
  const isWave = () => root.dataset.project === 'synaps'
  let reportAnchors: Float32Array = new Float32Array()
  let waveAnchors: Float32Array = new Float32Array()
  let last: SceneView | undefined
  let shift = Number(isWave())
  let approach = 0
  let tilt = 0
  let pitch = 0
  let over = false
  let moving = false

  function pulse() {
    wave.pulse()
    requestFrame()
  }
  root.addEventListener('projectpulse', pulse)

  function resize(view: SceneView) {
    if (last && last.width === view.width && last.height === view.height && last.focal === view.focal
      && last.visualTop === view.visualTop && last.visualBottom === view.visualBottom && last.mobile === view.mobile) {
      wave.setQuality(view)
      return
    }
    last = { ...view }
    reportAnchors = reports.resize(view, waveCapacity)
    waveAnchors = wave.resize(view, reportAnchors)
  }

  function update(frame: SceneFrame) {
    const { active, reduced, pointer, delta, opacity } = frame
    const synaps = isWave()
    shift = projectShift(shift, synaps, delta, reduced)
    const inside = active && !synaps && pointer.inside
    const picked = inside ? reports.pick(pointer.x, pointer.y) : -1
    if (over !== (picked >= 0)) {
      over = !over
      stage.classList.toggle('over-report', over)
    }
    const preview = active ? Number(root.dataset.preview ?? -1) : -1
    const selected = preview >= 0 ? preview : picked >= 0 ? picked : Number(root.dataset.pinned ?? -1)
    const response = reduced ? 1 : 1 - Math.exp(-delta * 10.8)
    const near = inside && !reduced && !!last && (last.mobile
      ? pointer.y >= last.visualTop - 0.05 : pointer.x >= 0.41)
    const spread = near || (!reduced && selected >= 0)
    const targetX = near ? pointer.x * 2 - 1 : 0
    const targetY = near ? pointer.y * 2 - 1 : 0
    approach += (Number(spread) - approach) * response
    tilt += (targetX - tilt) * response
    pitch += (targetY - pitch) * response
    const lighting = reports.update(opacity, shift, selected, response, approach, tilt, pitch)
    moving = !reduced && (lighting || synaps || shift > 0 || Math.abs(Number(spread) - approach)
      + Math.abs(targetX - tilt) + Math.abs(targetY - pitch) > 0.001)
    wave.update(frame, shift)
  }

  function deactivate() {
    stage.classList.remove('over-report')
    over = false
    approach = tilt = pitch = 0
    wave.reset()
  }

  return {
    scene,
    get anchors() { return isWave() ? waveAnchors : reportAnchors },
    resize, update, deactivate, needsAnimation() { return moving },
    click(x, y) {
      if (isWave()) {
        wave.pulse(x, y)
        requestFrame()
      } else {
        buttons[reports.pick(x, y)]?.click()
      }
    },
    dispose() {
      deactivate()
      root.removeEventListener('projectpulse', pulse)
      reports.dispose()
      wave.dispose()
      scene.clear()
    },
  }
}
