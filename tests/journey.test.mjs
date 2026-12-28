import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Vector2, Vector3 } from 'three'
import './modules.mjs'

const { chapterIds, stackedVisualTop } = await import('../src/scenes/scene.ts')
const { createJourneyState, sampleJourney, sampleReturn, measureJourney, sceneIds, chapterInteractive,
  sceneForHash, sceneLabel, aboutInteractive, journeyConfig } = await import('../src/scenes/journey.ts')
const { createNeuralScene } = await import('../src/scenes/About/neuralScene.ts')
const { nodeCapacity } = await import('../src/scenes/About/aboutConfig.ts')
const { matchNeurons } = await import('../src/scenes/About/networkMorph.ts')
const { layoutSkills, nodeCount } = await import('../src/scenes/Skills/network.ts')
const { createFlight } = await import('../src/components/effects/vortex/cameraFlight.ts')
const { createChapterTransition, projectTunnel, handoffBudget, returnHandoffCount, returnHeroCount } =
  await import('../src/components/effects/chapterTransition.ts')
const { contactCount } = await import('../src/scenes/Contact/wave.ts')
const { createVortexGeometry } = await import('../src/components/effects/vortex/createVortexGeometry.ts')
const { presets, vortexConfig } = await import('../src/components/effects/vortex/vortexConfig.ts')

const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024],
  [390, 844], [360, 800], [320, 568], [320, 480], [844, 390]]

function layoutFor(width, height, discrete) {
  return measureJourney(height, width < 481 || height < 610, discrete)
}

test('all six hashes open complete, interactive content in the regular and discrete layouts', () => {
  assert.deepEqual(sceneIds, ['hero', 'about', 'skills', 'projects', 'education', 'contact'])
  for (const [width, height] of sizes) {
    for (const discrete of [false, true]) {
      const layout = layoutFor(width, height, discrete)
      const state = createJourneyState()
      let last = -1
      for (const id of sceneIds) {
        const offset = layout.anchor[id]
        assert.ok(offset > last && offset <= layout.distance, id)
        last = offset
        assert.equal(sceneForHash('#' + id), id)
        sampleJourney(layout, offset, state)
        assert.equal(state.active, id)
        assert.equal(sceneLabel(state, false).toLowerCase(), id)
        assert.equal(aboutInteractive(state), id === 'about')
        for (const key of chapterIds) {
          assert.equal(chapterInteractive(state, key), id === key)
          assert.equal(state[key].opacity, Number(id === key))
          assert.equal(state[key].text, Number(id === key))
        }
      }
      assert.equal(sampleJourney(layout, layout.distance + 72, state).active, 'contact')
      assert.equal(sampleJourney(layout, -75, state).active, 'hero')
    }
  }
  assert.equal(sceneForHash('#skills-extra'), undefined)
  assert.equal(sceneForHash(''), undefined)
})

test('reversing scroll reconstructs each value, and disjoint chapters never render together', () => {
  const layout = measureJourney(768, false, false)
  const state = createJourneyState()
  const samples = []
  for (let i = 0; i <= 1200; i++) {
    const offset = i * layout.distance / 1200
    sampleJourney(layout, offset, state)
    samples.push(structuredClone(state))
    const visible = []
    if (state.about < 0.25) visible.push(0)
    if (state.about > 0 && state.skills.enter < 0.99) visible.push(1)
    let inputs = Number(aboutInteractive(state))
    for (const id of chapterIds) {
      const part = state[id]
      for (const value of Object.values(part)) assert.ok(value >= 0 && value <= 1)
      if (part.opacity) visible.push(sceneIds.indexOf(id))
      inputs += Number(chapterInteractive(state, id))
    }
    assert.ok(visible.length && visible.length <= 2 && visible.at(-1) - visible[0] <= 1)
    assert.ok(inputs <= 1)
  }
  for (let i = 1200; i >= 0; i--) {
    sampleJourney(layout, i * layout.distance / 1200, state)
    assert.deepEqual(state, samples[i])
  }
  for (const id of chapterIds) {
    const offset = layout.start[id] + layout.length[id] * journeyConfig[id].entry / 2
    assert.ok(Math.abs(sampleJourney(layout, offset, state)[id].enter - 0.5) < 1e-9)
    assert.match(sceneLabel(state, false), / → /)
  }
})

test('direct return omits intermediate scenes and cancels cleanly on native scroll', () => {
  const layout = measureJourney(900, false, false)
  const state = sampleJourney(layout, layout.anchor.contact, createJourneyState())
  let last = 1
  for (let i = 0; i <= 100; i++) {
    sampleReturn(state, i / 100)
    assert.equal(sceneLabel(state, true), 'Contact → Hero')
    assert.equal(state.active, i < 50 ? 'contact' : 'hero')
    assert.ok(state.contact.opacity <= last)
    last = state.contact.opacity
    assert.equal(state.skills.opacity + state.projects.opacity + state.education.opacity + state.about, 0)
  }
  assert.equal(last, 0)
  sampleReturn(state, 0.35)
  assert.deepEqual(sampleJourney(layout, layout.anchor.skills, state),
    sampleJourney(layout, layout.anchor.skills, createJourneyState()))
})

test('the closing wave, handoff and vortex share one particle budget during return', () => {
  for (const quality of Object.keys(presets)) {
    const preset = presets[quality]
    let previous = 0
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000
      const wave = contactCount(quality, t)
      const handoff = returnHandoffCount(handoffBudget[quality], t)
      const hero = returnHeroCount(quality, t)
      assert.ok(hero >= previous && hero > 0)
      assert.equal(wave + handoff + hero + preset.foreground, preset.particles + preset.foreground)
      previous = hero
    }
    assert.equal(previous, preset.particles)
  }
})

test('the About morph lands on every Skills sphere and exactly restores the original neuron matrices', () => {
  for (const [width, height] of sizes) {
    const mobile = width <= height || width <= 480
    const view = { width, height, mobile, focal: height * (mobile ? 0.5 : 1), ratio: 1,
      quality: 'medium', visualTop: mobile ? stackedVisualTop(height) : 0.13, visualBottom: 0.9 }
    const camera = new PerspectiveCamera(vortexConfig.camera.fov, width / height, 0.08, 48)
    camera.zoom = 2 * view.focal * Math.tan(camera.fov * Math.PI / 360) / height
    const pointer = new Vector2()
    const flight = createFlight(camera, new Vector2())
    flight.resize(width, height, 0.76, 0.45, view.focal)
    flight.update(1, 1)
    const network = createNeuralScene(mobile, camera, new Float32Array(nodeCapacity * 3))
    network.resize(width, height, view.focal, 1, 0.39, 0.54)
    const anchors = new Float32Array(3 * nodeCount)
    const style = new Float32Array(2 * nodeCount)
    layoutSkills(view, anchors, style)
    const matches = matchNeurons(network.graph, view, anchors, style)
    assert.equal(new Set(matches.filter(p => p.matched).map(p => p.target)).size, nodeCount)
    network.setHandoff(view, anchors, style)
    const group = network.scene.children[0]
    const spheres = group.children.find(mesh => mesh.isInstancedMesh)
    const edges = group.children.find(mesh => mesh.geometry.attributes.aStart)
    const update = t => network.update(1, 1 / 60, false, pointer, false, -1, t)
    update(0)
    const start = spheres.instanceMatrix.array.slice()
    const links = edges.geometry.attributes.aStart.array.slice()
    update(0.51)
    assert.notDeepEqual(edges.geometry.attributes.aStart.array, links)
    update(0.85)
    const matrix = new Matrix4()
    const p = new Vector3()
    for (let i = 0; i < matches.length; i++) {
      const { matched, target } = matches[i]
      spheres.getMatrixAt(i, matrix)
      if (!matched) {
        assert.ok(matrix.elements[0] < 0.0001)
        continue
      }
      p.setFromMatrixPosition(matrix).applyMatrix4(group.matrixWorld).project(camera)
      assert.ok(Math.abs(0.5 + p.x / 2 - anchors[3 * target]) * width < 0.001)
      assert.ok(Math.abs(0.5 - p.y / 2 - anchors[3 * target + 1]) * height < 0.001)
      const radius = matrix.elements[0] * view.focal / anchors[3 * target + 2]
      assert.ok(Math.abs(radius - style[2 * target]) < 0.001)
      assert.equal(spheres.geometry.attributes.aSurface.getX(i), style[2 * target + 1])
    }
    update(0.23)
    update(0)
    assert.deepEqual(spheres.instanceMatrix.array, start)
    assert.deepEqual(edges.geometry.attributes.aStart.array, links)
    network.dispose()
  }
})

test('the particle bridge reuses buffers, respects presets and has deterministic targets on real vortex paths', () => {
  const geometry = createVortexGeometry(presets.low)
  const paths = geometry.lines.attributes.position.array
  const view = { width: 1366, height: 768, focal: 768, ratio: 1.25, quality: 'medium' }
  const targets = projectTunnel(view, 0.76, 0.45, paths)
  assert.deepEqual(targets, projectTunnel(view, 0.76, 0.45, paths))
  assert.equal(targets.length, 3 * handoffBudget.medium)
  assert.ok(targets.every(Number.isFinite))
  assert.ok(targets.some((value, i) => i % 3 === 0 && value < 0.55))
  const source = new Float32Array([0.72, 0.65, 5, 0.38, 0.9, 3])
  const bridge = createChapterTransition()
  const points = bridge.scene.children[0]
  const from = points.geometry.attributes.position
  const to = points.geometry.attributes.aTarget
  for (const quality of ['high', 'low', 'medium']) {
    bridge.resize({ ...view, quality })
    assert.equal(points.geometry.drawRange.count, handoffBudget[quality])
    assert.equal(bridge.update(source, targets, 0, true), false)
    assert.equal(bridge.update(source, targets, 0.42, true), true)
    const versions = [from.version, to.version]
    for (const t of [0.72, 0.9, 0.89, 0.2, 0.42]) {
      assert.equal(bridge.update(source, targets, t, true), true)
      assert.deepEqual([from.version, to.version], versions)
      assert.equal(points.material.uniforms.uBlend.value, t)
    }
    assert.equal(bridge.update(source, targets, 1, true), false)
  }
  bridge.dispose()
  assert.equal(bridge.scene.children.length, 0)
  for (const resource of Object.values(geometry)) resource.dispose()
})

