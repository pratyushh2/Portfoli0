import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector2 } from 'three'
import './modules.mjs'

const { contactBudget, curveSamples, makeGrains, nearestWave, restingPoint, sampleCurve, waveWidth } =
  await import('../src/scenes/Contact/wave.ts')
const { createContactScene } = await import('../src/scenes/Contact/scene.ts')

const desktop = {
  width: 1672, height: 941, focal: 941, ratio: 1.25,
  quality: 'high', mobile: false, visualTop: 0.57, visualBottom: 0.88,
}
const mobile = { ...desktop, width: 320, height: 568, focal: 568, ratio: 1, quality: 'low', mobile: true }

function makeScene(requestFrame = () => {}) {
  const camera = new PerspectiveCamera()
  return createContactScene({ camera, requestFrame })
}

test('the particle ribbon travels through the lower edge and sweeps up the right', () => {
  const curve = sampleCurve(desktop)
  assert.equal(curve.length, curveSamples * 2)
  assert.ok(curve[0] < 0)
  assert.ok(curve.at(-1) < 0)
  assert.ok(curve.at(-2) > desktop.width)
  const trough = nearestWave(curve, desktop.width * 0.66, desktop.height * 0.9)
  assert.ok(trough.distance < 20)
  const curl = nearestWave(curve, desktop.width, desktop.height * 0.4)
  assert.ok(curl.distance < 16)
  assert.ok(curl.travel > trough.travel)
  assert.ok(nearestWave(curve, desktop.width * 0.5, desktop.height * 0.5).distance > 200)
})

test('anchors are visible positions of actual grains and preserve space for the copy on narrow screens', () => {
  const scene = makeScene()
  for (const view of [desktop, mobile]) {
    scene.resize(view)
    const anchors = scene.anchors
    assert.strictEqual(scene.anchors, anchors)
    assert.ok(anchors.length >= 8000 * 3)
    let inCopy = 0
    for (let i = 0; i < anchors.length; i += 3) {
      const [x, y, depth] = anchors.subarray(i, i + 3)
      assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1 && depth >= 2.1 && depth < 5.8)
      if (x > 0.17 && x < 0.83 && y < 0.59) inCopy++
    }
    assert.ok(inCopy < 0.003 * anchors.length / 3)
    const [points] = scene.scene.children
    const coords = points.geometry.attributes.aWave.array
    const positions = points.geometry.attributes.position.array
    const curve = sampleCurve(view)
    const expected = restingPoint(new Vector2(), curve, waveWidth(view), coords[0], coords[1], coords[2])
    const actualX = positions[0] * view.focal / coords[3] + view.width * 0.5
    const actualY = view.height * 0.5 - positions[1] * view.focal / coords[3]
    assert.ok(Math.abs(expected.x - actualX) < 0.001)
    assert.ok(Math.abs(expected.y - actualY) < 0.001)
  }
  scene.dispose()
})

test('all quality tiers use the same deterministic grain field and cyan is rare', () => {
  const first = makeGrains()
  const again = makeGrains()
  assert.deepEqual(first.coordinates, again.coordinates)
  assert.deepEqual(first.finish, again.finish)
  const count = first.finish.length / 4
  let cyan = 0
  for (let i = 3; i < first.finish.length; i += 4) cyan += first.finish[i]
  assert.ok(cyan > 0 && cyan < count * 0.002)
  const scene = makeScene()
  const [points] = scene.scene.children
  let original
  for (const [quality, expected] of [['high', 24_000], ['medium', 12_000], ['low', 6_000]]) {
    scene.resize({ ...desktop, quality })
    original ??= scene.anchors
    assert.strictEqual(scene.anchors, original)
    assert.equal(contactBudget[quality].count, expected)
    assert.equal(points.geometry.drawRange.count, expected)
  }
  scene.dispose()
})

test('pointer effects and traveling pulse accept only active wave inputs and recover on exit', () => {
  let wakes = 0
  const scene = makeScene(() => wakes++)
  scene.resize(desktop)
  const [points] = scene.scene.children
  const uniform = points.material.uniforms
  const frame = {
    time: 4, delta: 0.1, reduced: false, progress: 0.8, enter: 1, exit: 0, opacity: 0.72, active: true,
    pointer: { x: 0.66, y: 0.9, inside: true, speed: 800, vx: 700, vy: 380 },
  }
  scene.update(frame)
  assert.equal(uniform.uOpacity.value, frame.opacity)
  assert.ok(uniform.uPointer.value.z > 0 && uniform.uVelocity.value.x > 0)
  scene.click(0.35, 0.35)
  assert.equal(wakes, 0)
  scene.click(frame.pointer.x, frame.pointer.y)
  assert.equal(wakes, 1)
  assert.equal(uniform.uPulse.value.y, 0)
  assert.ok(uniform.uPulse.value.x > 0)
  scene.update({ ...frame, pointer: { ...frame.pointer, inside: false } })
  assert.equal(uniform.uPulse.value.y, 0.1)
  for (let i = 0; i < 16; i++) scene.update({ ...frame, pointer: { ...frame.pointer, inside: false } })
  assert.ok(uniform.uPulse.value.y >= 1.28 && uniform.uPointer.value.z < 0.001)
  scene.update({ ...frame, reduced: true })
  assert.equal(uniform.uTravel.value, 0)
  assert.equal(uniform.uTime.value, 0)
  assert.equal(uniform.uPointer.value.z, 0)
  scene.click(frame.pointer.x, frame.pointer.y)
  assert.equal(wakes, 1)
  scene.update(frame)
  scene.deactivate()
  scene.click(frame.pointer.x, frame.pointer.y)
  assert.equal(wakes, 1)
  scene.dispose()
  assert.equal(scene.scene.children.length, 0)
})
