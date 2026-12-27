// Run the complete suite with node --test --test-isolation=none tests/*.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import './modules.mjs'

const { createQuality } = await import('../src/components/effects/vortex/quality.ts')
const { presets } = await import('../src/components/effects/vortex/vortexConfig.ts')
const { createMonitor } = await import('../src/components/effects/vortex/performanceMonitor.ts')
const { indicesPerStrand } = await import('../src/components/effects/vortex/createStreamlines.ts')
const { createVortexGeometry, selectDrawRanges } = await import('../src/components/effects/vortex/createVortexGeometry.ts')
const { startVortexLoop } = await import('../src/components/effects/vortex/vortexLoop.ts')
const { packGeometry, unpackGeometry } = await import('../src/components/effects/vortex/geometryTransfer.ts')

function feed(controller, seconds, interval, upgrade = true) {
  for (let i = 0; i < Math.floor(seconds / interval); i++) controller.observe(interval, upgrade)
}

test('quality ignores a single stall and requires sustained slow or fast samples', () => {
  const quality = createQuality(null, false, false)
  feed(quality, 3, 0.016)
  quality.observe(0.1, true)
  feed(quality, 1, 0.032)
  assert.equal(quality.label, 'high')
  feed(quality, 3, 0.032)
  assert.equal(quality.label, 'medium')
  feed(quality, 4, 0.045)
  assert.equal(quality.label, 'medium')
  feed(quality, 7, 0.045)
  assert.equal(quality.label, 'low')
  feed(quality, 17, 0.016, false)
  assert.equal(quality.label, 'low')
  feed(quality, 7, 0.016)
  assert.equal(quality.label, 'medium')
  feed(quality, 15, 0.016)
  assert.equal(quality.label, 'high')
})

test('manual presets remain fixed and an invalid override falls back to automatic selection', () => {
  for (const label of Object.keys(presets)) {
    const q = createQuality(label, true, true)
    feed(q, 18, 0.04)
    feed(q, 20, 0.016)
    assert.equal(q.current, presets[label])
    assert.equal(q.capacity, presets[label])
  }
  const limited = createQuality('invalid', true, true)
  assert.equal(limited.label, 'low')
  feed(limited, 35, 0.016)
  assert.equal(limited.label, 'medium')
})

test('quality changes keep the same buffers, valid indexed points and complete line segments', () => {
  const geometry = createVortexGeometry(presets.high)
  const { grains, foreground, lines, surface, paths } = geometry
  const positions = grains.attributes.position.array
  const ids = grains.index.array
  assert.equal(new Set(ids).size, positions.length / 3)
  assert.ok(ids.every(index => index < grains.attributes.position.count))
  assert.ok(lines.index.array.every(index => index < lines.attributes.position.count))
  for (const preset of [presets.high, presets.medium, presets.low, presets.high]) {
    selectDrawRanges(geometry, preset)
    assert.equal(grains.drawRange.count, preset.particles)
    assert.equal(foreground.drawRange.count, preset.foreground)
    assert.equal(lines.drawRange.count, preset.strands * indicesPerStrand)
    assert.equal(grains.attributes.position.array, positions)
    assert.equal(grains.index.array, ids)
  }
  for (const geometry of [surface, lines]) {
    const { position, aFlow, aRadial } = geometry.attributes
    const { width, height, data } = paths.image
    for (let i = 0; i < position.count; i += 23) {
      const index = 4 * (width * (height - 1) + Math.round(aFlow.getX(i) * (width - 1)))
      assert.ok(Math.abs(position.getX(i) - data[index] - aRadial.getX(i)) < 0.000001)
      assert.ok(Math.abs(position.getY(i) - data[index + 1] - aRadial.getY(i)) < 0.000001)
    }
  }
  for (const geometry of [grains, foreground, lines, surface, paths]) geometry.dispose()
})

test('worker transfer preserves all indexed paths, geometry and shader attributes', () => {
  const original = createVortexGeometry(presets.medium)
  const { payload, buffers } = packGeometry(original)
  const sent = structuredClone(payload, { transfer: buffers })
  assert.ok(buffers.every(buffer => buffer.byteLength === 0))
  const result = unpackGeometry(sent)
  const expected = createVortexGeometry(presets.medium)
  assert.deepEqual(result.paths.image, expected.paths.image)
  for (const name of ['grains', 'foreground', 'surface', 'lines']) {
    assert.deepEqual(result[name].index?.array, expected[name].index?.array)
    for (const [key, value] of Object.entries(expected[name].attributes)) {
      assert.equal(result[name].attributes[key].itemSize, value.itemSize)
      assert.deepEqual(result[name].attributes[key].array, value.array)
    }
  }
  for (const geometry of [original, result, expected]) {
    for (const item of Object.values(geometry)) item.dispose()
  }
})

test('one frame per tick, coalesced scroll, capped animation time and uncapped monitor time', () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  const canvas = Object.assign(new EventTarget(), { style: {} })
  const queue = new Map()
  let next = 0
  let observe
  let scrolls = 0
  let animate = true
  let sample
  globalThis.window = Object.assign(new EventTarget(), { matchMedia: () => media })
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  globalThis.requestAnimationFrame = callback => { queue.set(++next, callback); return next }
  globalThis.cancelAnimationFrame = id => queue.delete(id)
  globalThis.IntersectionObserver = class {
    constructor(fn) { observe = value => fn([{ isIntersecting: value }]) }
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = class { observe() {} disconnect() {} }
  function tick(now) {
    assert.equal(queue.size, 1)
    const [id, run] = queue.entries().next().value
    queue.delete(id)
    run(now)
  }
  const stop = startVortexLoop(canvas, {}, (...frame) => {
    sample = frame
    return true
  }, () => {}, () => scrolls++, () => animate)
  observe(true)
  tick(0)
  for (let i = 0; i < 40; i++) window.dispatchEvent(new Event('scroll'))
  tick(300)
  assert.deepEqual(sample, [0.1, false, 0.1, 0.3])
  assert.equal(scrolls, 1)
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  stop.requestFrame()
  assert.equal(queue.size, 0)
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  tick(5000)
  assert.equal(sample[2], 0)
  animate = false
  tick(5008)
  assert.equal(queue.size, 0)
  animate = true
  window.dispatchEvent(new Event('scroll'))
  tick(5012)
  assert.equal(queue.size, 1)
  assert.equal(sample[2], 0)
  media.matches = true
  media.dispatchEvent(new Event('change'))
  tick(5016)
  assert.equal(queue.size, 0)
  observe(false)
  stop.requestFrame()
  assert.equal(queue.size, 0)
  stop()
  for (const key of ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame',
    'IntersectionObserver', 'ResizeObserver']) delete globalThis[key]
})

test('monitor counts multiple passes and restores renderer flags on disposal', () => {
  let removed = false
  const panel = { style: {}, setAttribute() {}, remove() { removed = true } }
  globalThis.document = { createElement: () => panel, body: { append() {} } }
  const renderer = { domElement: { width: 800, height: 600 }, info: {
    autoReset: true, reset() { this.render = { calls: 0, points: 0 } },
    memory: { geometries: 5, textures: 1 },
  } }
  const monitor = createMonitor(renderer)
  assert.equal(renderer.info.autoReset, false)
  monitor.begin()
  renderer.info.render.calls += 4
  renderer.info.render.points += 35300
  renderer.info.render.calls += 1
  renderer.info.render.points += 120
  monitor.end(0, 'medium', 'Hero', false)
  assert.match(panel.textContent, /5 calls +35420 particles/)
  assert.match(panel.textContent, /800 × 600 px/)
  monitor.dispose()
  assert.equal(renderer.info.autoReset, true)
  assert.ok(removed)
  delete globalThis.document
})

