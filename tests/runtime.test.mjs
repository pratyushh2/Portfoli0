import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Scene } from 'three'
import './modules.mjs'

const { webglChapters: chapterIds } = await import('../src/scenes/scene.ts')
const { createJourneyState, measureJourney, sampleJourney, sampleReturn } = await import('../src/scenes/journey.ts')
const { createChapterRuntime } = await import('../src/components/effects/chapterRuntime.ts')
const { startVortexLoop } = await import('../src/components/effects/vortex/vortexLoop.ts')
const view = { width: 1440, height: 900, ratio: 1.25, quality: 'medium', focal: 900,
  visualTop: 0.13, visualBottom: 0.89, mobile: false }
const layout = measureJourney(900, false, false)

class Surface extends EventTarget {
  dataset = {}
  style = { setProperty() {}, removeProperty() {} }
  classList = { add() {}, remove() {}, toggle() {} }
  querySelectorAll() { return [] }
  querySelector() { return this }
  toggleAttribute() {}
  getBoundingClientRect() { return { left: 24, top: -12, width: view.width, height: view.height } }
  event(type, x = 0.7, y = 0.5, more = {}) {
    this.dispatchEvent(Object.assign(new Event(type), {
      isPrimary: true, pointerType: 'mouse', clientX: x * view.width + 24, clientY: y * view.height - 12,
      button: 0, ...more,
    }))
  }
}

function createHarness(t, factories) {
  const stage = new Surface()
  const passes = []
  const idle = new Map()
  let frames = 0
  let task = 0
  globalThis.window = Object.assign(new EventTarget(), {
    requestIdleCallback(fn) { idle.set(++task, fn); return task },
    cancelIdleCallback(id) { idle.delete(id) },
  })
  globalThis.document = { hidden: false, createElement: () => ({ getContext() { return null } }) }
  const network = { setHandoff() {} }
  const camera = new PerspectiveCamera(53.13, view.width / view.height, 0.08, 48)
  const runtime = createChapterRuntime(stage, camera, () => frames++, undefined, factories)
  const renderer = {
    render(scene, lens) {
      assert.equal(lens, camera)
      scene.updateMatrixWorld()
      passes.push(scene)
    },
    clearDepth() {},
  }
  runtime.resize(view, 0.76, 0.45)
  const state = createJourneyState()
  const run = (offset, reduced = false, returning = false) => {
    passes.length = 0
    if (returning) sampleReturn(state, offset)
    else sampleJourney(layout, offset, state)
    runtime.prepare(state, network, reduced, returning)
    if (state.skills.enter > 0.7 || returning) runtime.render(renderer, state, 2, 1 / 60, reduced, returning)
    return passes
  }
  t.after(() => {
    runtime.dispose()
    delete globalThis.window
    delete globalThis.document
  })
  return { runtime, run, stage, state, camera, idle, frames: () => frames }
}

test('only neighbouring scenes update, even under skipped and reversed scroll positions', t => {
  const events = []
  const builds = {}
  const disposals = {}
  const inputs = []
  const factories = Object.fromEntries(chapterIds.map(id => [id, ({ camera }) => {
    builds[id] = (builds[id] ?? 0) + 1
    const scene = new Scene()
    scene.name = id
    return {
      scene, anchors: new Float32Array([0.6, 0.45, 5]), nodeStyle: new Float32Array([25, 1]),
      resize(v) { assert.equal(v.width, 1440) },
      update(frame) {
        events.push(id)
        if (frame.active) inputs.push(id)
        assert.equal(camera.position.z, scene.position.z)
        assert.ok(frame.opacity > 0 && frame.opacity <= 1)
      },
      click(x, y) { events.push([id, x, y]) },
      dispose() { disposals[id] = (disposals[id] ?? 0) + 1 },
    }
  }]))
  const { runtime, run, stage, idle, camera, frames } = createHarness(t, factories)
  run(layout.anchor.hero)
  assert.deepEqual(builds, {})
  run(layout.anchor.about)
  assert.equal(idle.size, 1)
  run(layout.anchor.hero)
  assert.equal(idle.size, 0)
  stage.event('click')
  assert.equal(events.length, 0)
  for (const id of ['contact', 'education', 'skills', 'projects', 'skills', 'education', 'contact']) {
    camera.position.set(1, -1, -10)
    const passes = run(layout.anchor[id])
    assert.equal(camera.position.x, 0)
    assert.equal(camera.position.y, 0)
    if (id === 'projects') {
      assert.equal(passes.length, 0)
      assert.deepEqual(inputs, [])
      stage.event('click', 0.25, 0.75, { pointerType: 'touch' })
      assert.deepEqual(events, [])
      continue
    }
    assert.equal(passes.length, 1)
    assert.equal(passes[0].name, id)
    assert.deepEqual(events.splice(0), [id])
    assert.deepEqual(inputs.splice(0), [id])
    stage.event('click', 0.25, 0.75, { button: 2 })
    stage.event('click', 0.25, 0.75, { pointerType: 'touch' })
    assert.deepEqual(events.splice(0), [[id, 0.25, 0.75]])
  }
  const overlap = layout.start.education + 0.22 * layout.length.education
  assert.deepEqual(run(overlap).map(scene => scene.name), ['education', ''])
  assert.deepEqual(events.splice(0), ['education'])
  assert.deepEqual(inputs, [])
  stage.event('click')
  assert.deepEqual(events, [])
  run(layout.anchor.contact)
  assert.deepEqual(run(0.4, false, true).map(scene => scene.name), ['contact', ''])
  assert.deepEqual(builds, { skills: 1, education: 1, contact: 1 })
  runtime.dispose()
  assert.deepEqual(disposals, builds)
  assert.equal(idle.size, 0)
  const before = frames()
  stage.event('pointermove')
  stage.event('scenechange')
  assert.equal(frames(), before)
})

test('actual chapter objects idle when settled, wake for input, reuse geometry and dispose after repeated visits', t => {
  const { runtime, stage, run, state, frames } = createHarness(t)
  const cached = new Map()
  for (const id of chapterIds) {
    const [scene] = run(layout.anchor[id])
    assert.ok(scene.children.length)
    const resources = new Set()
    scene.traverse(mesh => {
      if (mesh.geometry) resources.add(mesh.geometry)
      if (mesh.material) resources.add(mesh.material)
      if (mesh.material?.uniforms?.uInk) resources.add(mesh.material.uniforms.uInk.value)
    })
    cached.set(id, scene)
    for (const resource of resources) resource.addEventListener('dispose', () => resources.delete(resource))
    t.after(() => assert.equal(resources.size, 0, id))
    assert.equal(runtime.needsAnimation(state), id === 'contact' || id === 'skills')
  }
  for (let i = 0; i < 5; i++) {
    for (const id of ['education', 'projects', 'skills', 'contact']) {
      assert.equal(run(layout.anchor[id])[0], cached.get(id))
    }
  }
  for (const id of ['education']) {
    run(layout.anchor[id])
    const before = frames()
    stage.event('pointermove', 0.72, 0.56)
    assert.ok(frames() > before)
    run(layout.anchor[id])
    assert.equal(runtime.needsAnimation(state), true)
    stage.event('pointerleave')
    for (let i = 0; i < 90; i++) run(layout.anchor[id])
    assert.equal(runtime.needsAnimation(state), false)
  }
  assert.deepEqual(run(layout.anchor.projects), [])
  const before = frames()
  stage.event('pointermove')
  stage.event('click')
  assert.equal(frames(), before)
  stage.event('scenechange')
  assert.equal(frames(), before + 1)
  run(layout.anchor.projects, true)
  assert.equal(runtime.needsAnimation(state), false)
  runtime.dispose()
  for (const scene of cached.values()) assert.equal(scene.children.length, 0)
})

test('each chapter shader receives its declared attributes, uniforms and matching varyings', t => {
  const { run } = createHarness(t)
  const shaders = new Set()
  function declarations(source, name) {
    const values = new Map()
    for (const [, keyword, type, names] of source.matchAll(/\b(uniform|attribute|varying)\s+(\w+)\s+([^;]+);/g)) {
      if (keyword !== name) continue
      for (const value of names.split(',')) values.set(value.trim().split('[')[0], type)
    }
    return values
  }
  function validate(item) {
    const material = item.material
    if (!material?.isShaderMaterial || shaders.has(material)) return
    shaders.add(material)
    const { vertexShader: vertex, fragmentShader: fragment } = material
    const outputs = declarations(vertex, 'varying')
    for (const [name, type] of declarations(fragment, 'varying')) assert.equal(outputs.get(name), type, name)
    for (const name of declarations(vertex + '\n' + fragment, 'uniform').keys()) {
      assert.ok(material.uniforms[name]?.value !== undefined, name)
    }
    for (const [name, type] of declarations(vertex, 'attribute')) {
      const attribute = item.geometry.getAttribute(name)
      assert.equal(attribute?.itemSize, type === 'float' ? 1 : Number(type.at(-1)), name)
      const count = attribute.isInstancedBufferAttribute
        ? item.count ?? item.geometry.instanceCount : item.geometry.attributes.position.count
      assert.ok(attribute.count >= count, name)
      assert.ok(attribute.array.every(Number.isFinite), name)
    }
  }
  for (const id of chapterIds) {
    const [scene] = run(layout.anchor[id])
    const prior = shaders.size
    scene.traverse(validate)
    // The travel star and map share one point buffer and one shader.
    assert.equal(shaders.size - prior, id === 'skills' ? 3 : 1, id)
  }
  for (const pass of run(layout.start.education + 0.1 * layout.length.education)) pass.traverse(validate)
  assert.equal(shaders.size, 6, 'includes the shared handoff shader')
})

test('the same transition cloud follows both document offsets and stays idle during project reading', t => {
  const { run, state, runtime } = createHarness(t)
  const first = run(layout.start.projects + layout.projectEntry * 0.52).at(-1)
  const bridge = first.children[0]
  const { uTargetY, uSourceY } = bridge.material.uniforms
  assert.equal(uTargetY.value, state.firstTop)
  const geometry = bridge.geometry
  const startVersion = geometry.attributes.position.version
  const endVersion = geometry.attributes.aTarget.version
  for (const t of [0.67, 0.5, 0.33, 0.57]) {
    assert.equal(run(layout.start.projects + layout.projectEntry * t).at(-1), first)
    assert.equal(uTargetY.value, state.firstTop)
    assert.equal(geometry.attributes.position.version, startVersion)
    assert.equal(geometry.attributes.aTarget.version, endVersion)
  }
  for (const y of [layout.anchor.projects, layout.projectTop + layout.first, layout.start.education]) {
    assert.deepEqual(run(y), [])
    assert.equal(runtime.needsAnimation(state), false)
  }
  const last = run(layout.start.education + layout.length.education * 0.22).at(-1)
  assert.equal(last, first)
  assert.equal(uSourceY.value, state.secondTop)
  assert.equal(uTargetY.value, 0)
  assert.equal(last.children[0].geometry, geometry)
})

test('one scheduler resumes motion on input, stops when settled and sleeps through suspension and context loss', t => {
  const media = Object.assign(new EventTarget(), { matches: false })
  const stage = new Surface()
  let inView
  const queue = new Map()
  let serial = 0
  globalThis.window = Object.assign(new EventTarget(), { matchMedia: () => media })
  globalThis.document = Object.assign(new EventTarget(), { hidden: false })
  globalThis.requestAnimationFrame = fn => { queue.set(++serial, fn); return serial }
  globalThis.cancelAnimationFrame = index => queue.delete(index)
  globalThis.IntersectionObserver = class {
    constructor(fn) { inView = value => fn([{ isIntersecting: value }]) }
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = class { observe() {} disconnect() {} }
  let moving = false
  let shouldMove = false
  const ticks = []
  const availability = []
  const stop = startVortexLoop(stage, {}, (time, dirty, delta) => {
    moving = shouldMove
    ticks.push([dirty, delta])
    return true
  }, () => {}, undefined, () => moving, available => availability.push(available))
  t.after(() => {
    stop()
    for (const name of ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame',
      'IntersectionObserver', 'ResizeObserver']) delete globalThis[name]
  })
  function tick(now) {
    assert.equal(queue.size, 1)
    const [id, fn] = queue.entries().next().value
    queue.delete(id)
    fn(now)
  }
  inView(true)
  tick(0)
  assert.equal(queue.size, 0)
  shouldMove = true
  stop.requestFrame()
  stop.requestFrame()
  tick(2500)
  tick(2516)
  assert.deepEqual(ticks.at(-1), [false, 0.016])
  shouldMove = false
  tick(2532)
  assert.equal(queue.size, 0)
  stop.setSuspended(true)
  window.dispatchEvent(new Event('resize'))
  window.dispatchEvent(new Event('scroll'))
  stop.requestFrame()
  assert.equal(queue.size, 0)
  stop.setSuspended(false)
  tick(5300)
  assert.deepEqual(ticks.at(-1), [true, 0])
  stage.event('webglcontextlost')
  stop.requestFrame()
  assert.equal(queue.size, 0)
  stage.event('webglcontextrestored')
  assert.deepEqual(availability, [false, true])
  tick(7350)
  assert.deepEqual(ticks.at(-1), [true, 0])
  media.matches = true
  shouldMove = true
  media.dispatchEvent(new Event('change'))
  tick(7400)
  assert.equal(queue.size, 0)
  inView(false)
  stop.requestFrame()
  assert.equal(queue.size, 0)
})

