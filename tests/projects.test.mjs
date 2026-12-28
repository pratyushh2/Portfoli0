import assert from 'node:assert/strict'
import test from 'node:test'
import './modules.mjs'

const { createProjectsScene, projectShift } = await import('../src/scenes/Projects/scene.ts')
const { reportLayout } = await import('../src/scenes/Projects/reports.ts')
const { projects, filingExample } = await import('../src/data/projects.ts')

function fixture(width = 1672, height = 941, quality = 'medium') {
  const mobile = width <= height || width <= 480
  const aspect = width / height
  const zoom = mobile ? Math.min(0.65, Math.max(0.42, aspect * 0.94))
    : Math.max(aspect * 0.47, Math.min(1, aspect * 0.74))
  const view = {
    width, height, mobile, focal: height * zoom, quality, ratio: 1,
    visualTop: mobile ? 0.62 : 0.13, visualBottom: mobile ? 0.9 : 0.89,
  }
  const dataset = { project: projects[0].id }
  const events = []
  const root = Object.assign(new EventTarget(), {
    dataset, style: { setProperty() {}, removeProperty() {} },
    querySelectorAll: () => [0, 1, 2].map(i => ({ click() { events.push(i) } })),
  })
  const stage = { classList: { toggle() {}, remove() {} } }
  const layer = createProjectsScene({ root, stage, requestFrame: () => events.push('frame') })
  layer.resize(view)
  const frame = {
    active: true, reduced: false, opacity: 0.74, progress: 0.6, delta: 1 / 60,
    pointer: { x: 0.7, y: 0.45, inside: false, speed: 0 },
  }
  return { layer, root, events, view, frame }
}

test('the owner’s two projects and the traceable filing example', () => {
  assert.deepEqual(projects.map(p => p.title), ['Filing Intelligence Platform', 'SYNAPS'])
  assert.equal(filingExample.answer, '52 weeks [1]')
  assert.ok(filingExample.url.includes(encodeURIComponent(filingExample.excerpt)))
})

test('reversible 720ms shift, bounded under interruptions and immediate with reduced motion', () => {
  const halfway = projectShift(0, true, 0.36, false)
  assert.equal(halfway, 0.5)
  const reversed = projectShift(halfway, false, 0.072, false)
  assert.equal(projectShift(reversed, true, 0.072, false), halfway)
  assert.equal(projectShift(1, false, 0.72, false), 0)
  assert.equal(projectShift(0.94, true, 0.1, false), 1)
  assert.equal(projectShift(0.04, false, 0.1, false), 0)
  for (const target of [true, false]) assert.equal(projectShift(0.2, target, 0, true), Number(target))
})

for (const [w, h] of [[1672, 941], [2560, 1080], [844, 390], [510, 507], [768, 1024], [390, 845], [320, 568]]) {
  test(w + '×' + h + ' keeps both footprints in the illustration region and all three sheets pickable', () => {
    const { layer, root, view, frame, events } = fixture(w, h)
    const { x, center, size } = reportLayout(view)
    layer.update(frame)
    const reports = layer.anchors
    for (const offset of [0, 0.45, 0.68]) layer.click(x + offset * size / w, center)
    layer.click(0, 0)
    assert.deepEqual(events, [0, 1, 2])
    root.dataset.project = 'synaps'
    const waves = layer.anchors
    assert.notEqual(reports, waves)
    for (const buffer of [reports, waves]) {
      assert.ok(buffer.length > 0)
      for (let i = 0; i < buffer.length; i += 3) {
        assert.ok(buffer[i] > (view.mobile ? 0 : 0.43) && buffer[i] < 1, 'x = ' + buffer[i])
        assert.ok(buffer[i + 1] > view.visualTop && buffer[i + 1] < view.visualBottom, 'y = ' + buffer[i + 1])
        assert.ok(buffer[i + 2] > 0 && buffer[i + 2] < 48)
      }
    }
    for (let i = 0; i < 60; i++) layer.update(frame)
    assert.equal(layer.anchors, waves)
    root.dataset.project = 'filing'
    assert.equal(layer.anchors, reports)
    layer.dispose()
  })
}

test('selection, local interaction, chapter opacity, quality, static preference and disposal', () => {
  const { layer, root, events, frame, view } = fixture()
  const points = layer.scene.children.find(child => child.isPoints)
  const lines = layer.scene.children.find(child => child.isLineSegments)
  const front = layer.scene.children.find(child => child.material.uniforms?.uLight)
  const amount = points.material.uniforms
  const medium = points.geometry.drawRange.count
  const anchors = layer.anchors
  const geometry = points.geometry
  layer.resize({ ...view, quality: 'low' })
  assert.equal(points.geometry, geometry)
  assert.equal(layer.anchors, anchors)
  assert.ok(points.geometry.drawRange.count < medium)
  assert.equal(lines.geometry.drawRange.count % 2, 0)
  frame.reduced = true
  root.dataset.pinned = '0'
  layer.update(frame)
  assert.equal(front.material.uniforms.uLight.value, 1)
  assert.equal(front.material.uniforms.uOpacity.value, frame.opacity)
  assert.equal(points.visible, false)
  root.dataset.project = 'synaps'
  layer.update(frame)
  assert.equal(points.visible, true)
  assert.equal(front.visible, false)
  assert.equal(amount.uOpacity.value, frame.opacity)
  assert.equal(amount.uTime.value, 0)
  layer.click(0.6, 0.4)
  assert.deepEqual(amount.uPulse.value.toArray(), [0.6, 0.4, 0])
  root.dispatchEvent(new Event('projectpulse'))
  assert.deepEqual(events, ['frame', 'frame'])
  frame.reduced = false
  frame.pointer.inside = true
  frame.pointer.speed = 700
  layer.update(frame)
  assert.equal(amount.uTouch.value.z, 1)
  frame.pointer.speed = 0
  for (let i = 0; i < 30; i++) layer.update(frame)
  assert.ok(amount.uTouch.value.z < 0.01)
  layer.deactivate()
  assert.equal(amount.uTouch.value.z, 0)
  layer.dispose()
  assert.equal(layer.scene.children.length, 0)
  root.dispatchEvent(new Event('projectpulse'))
  assert.equal(events.length, 2)
})
