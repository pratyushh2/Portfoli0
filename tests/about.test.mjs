// Run with Node 24: node --test --test-isolation=none tests/about.test.mjs
import assert from 'node:assert/strict'
import './modules.mjs'
import test from 'node:test'
import { PerspectiveCamera, Vector2 } from 'three'

const { aboutConfig, nodeCapacity } = await import('../src/scenes/About/aboutConfig.ts')
const { createNeuralScene } = await import('../src/scenes/About/neuralScene.ts')
const { createGraph } = await import('../src/scenes/About/network.ts')
const { createSignals, routeThrough } = await import('../src/scenes/About/signals.ts')
const { sceneProgress, ramp } = await import('../src/scenes/Hero/heroTimeline.ts')
const { heroConfig } = await import('../src/scenes/Hero/heroConfig.ts')
const { createFlight } = await import('../src/components/effects/vortex/cameraFlight.ts')
const { vortexConfig } = await import('../src/components/effects/vortex/vortexConfig.ts')

test('scroll origin, handoff, fragment destination and final state', () => {
  for (const height of [568, 844, 941, 1080]) {
    const a = Math.round(heroConfig.exit.distance * height)
    const b = Math.round(aboutConfig.scroll.distance * height)
    assert.deepEqual(sceneProgress(-20, a, b), { hero: 0, about: 0 })
    assert.deepEqual(sceneProgress(a, a, b), { hero: 1, about: 0 })
    assert.deepEqual(sceneProgress(a + b, a, b), { hero: 1, about: 1 })
    const anchor = Math.ceil(b * aboutConfig.scroll.anchor)
    assert.ok(sceneProgress(a + anchor, a, b).about >= aboutConfig.scroll.action[1])
    assert.deepEqual(sceneProgress(0, 0, height), { hero: 0, about: 0 })
    assert.deepEqual(sceneProgress(Math.ceil(height / 2), 0, height), { hero: 1, about: 1 })
  }
})

for (const mobile of [false, true]) {
  const graph = createGraph(mobile)
  const { nodes, columns, edges } = graph
  const device = mobile ? 'mobile' : 'desktop'
  test(device + ' routes from every neuron traverse valid adjacent edges', () => {
    assert.ok(nodes.length <= nodeCapacity)
    assert.deepEqual(graph, createGraph(mobile))
    nodes.forEach((node, i) => {
      if (node.layer) assert.ok(node.inputs.length)
      if (node.layer < columns.length - 1) assert.ok(node.outputs.length)
      for (const sample of [0, 0.5, 0.999]) {
        const path = routeThrough(graph, i, () => sample)
        assert.equal(path.route[0], i)
        assert.equal(path.route.length, path.reverse ? columns.length : columns.length - node.layer)
        path.edges.forEach((id, j) => {
          const { from, to } = edges[id]
          assert.equal(nodes[to].layer, nodes[from].layer + 1)
          assert.equal(path.route[j], path.reverse ? to : from)
          assert.equal(path.route[j + 1], path.reverse ? from : to)
        })
      }
    })
  })

  test(device + ' guided, reverse, layer, click and reduced-motion signals', () => {
    const signals = createSignals(graph)
    const { guidedSeconds, stepSeconds, afterglow } = aboutConfig.signal
    const active = () => Array.from(edges.keys()).filter(id => signals.light[id] > 0)
    signals.send('guided')
    signals.update(0, false)
    const path = active()
    assert.equal(path.length, columns.length - 1)
    for (let i = 0; i < columns.length; i++) {
      if (i) signals.update(guidedSeconds, false)
      const node = i ? edges[path[i - 1]].to : edges[path[0]].from
      assert.ok(signals.nodes[node] >= 0.99)
    }
    signals.send('reverse')
    signals.update(stepSeconds / 4, false)
    assert.deepEqual(active(), path)
    assert.ok(Math.abs(signals.head[path.at(-1)] - 0.75) < 1e-5)
    signals.send('layers')
    signals.update(stepSeconds, false)
    for (const id of columns[1]) assert.ok(signals.nodes[id] >= 1)
    signals.send(columns.at(-1)[0])
    signals.update(0, false)
    assert.ok(signals.nodes[columns.at(-1)[0]] >= 1)
    signals.update(stepSeconds * (columns.length - 1) + afterglow + 0.01, false)
    assert.equal(active().length, 0)
    signals.send('path')
    signals.update(0, true)
    const snapshot = signals.light.slice()
    signals.update(10, true)
    assert.deepEqual(snapshot, signals.light)
    assert.equal(active().length, columns.length - 1)
    assert.ok(signals.strength.every(value => value === 0))
  })
}

for (const [width, height, copyBottom] of [
  [1672, 941, 0.8], [1000, 900, 0.8], [844, 390, 0.8], [512, 508, 0.8],
  [768, 1024, 0.48], [390, 845, 0.56], [320, 568, 0.74],
]) {
  test(width + 'x' + height + ' projection, picking and reversible particle destinations', () => {
    const mobile = width <= height || width <= 480
    const { fov, near, far } = vortexConfig.camera
    const camera = new PerspectiveCamera(fov, 1, near, far)
    const aspect = width / height
    camera.zoom = mobile ? Math.min(0.65, Math.max(0.42, aspect * 0.94))
      : Math.max(aspect * 0.47, Math.min(1, aspect * 0.74))
    const focal = height * camera.zoom / (2 * Math.tan(fov * Math.PI / 360))
    const flight = createFlight(camera, new Vector2())
    flight.resize(width, height, 0.76, 0.45, focal)
    const targets = new Float32Array(nodeCapacity * 3)
    const network = createNeuralScene(mobile, camera, targets)
    const copyRight = Math.max(20 / width, 0.033) + (height <= 510 ? 0.39 : 0.354)
    network.resize(width, height, focal, 1, copyRight, copyBottom)
    const pointer = new Vector2()
    function sample(p) {
      flight.update(1, ramp(p, 0, aboutConfig.scroll.assembly))
      network.update(p, 0, false, pointer, false, -1)
      return targets.slice()
    }
    const frames = [0.01, 0.05, 0.14, 0.24].map(p => [p, sample(p)])
    sample(0.5)
    const group = network.scene.children[0]
    let visible = 0
    network.graph.nodes.forEach((node, i) => {
      const position = node.position.clone().applyMatrix4(group.matrixWorld)
      const radius = node.radius * focal / (camera.position.z - position.z)
      position.project(camera)
      const x = (position.x + 1) / 2
      const y = (1 - position.y) / 2
      assert.ok(mobile ? y - radius / height > copyBottom : x - radius / width > copyRight)
      if (x > 1) return
      assert.equal(network.pick(pointer.copy(position)), i)
      visible++
    })
    assert.ok(visible >= network.graph.nodes.length - 2)
    for (const [p, expected] of frames.reverse()) {
      assert.ok(expected.every(Number.isFinite))
      assert.deepEqual(sample(p), expected)
    }
    flight.update(0)
    assert.equal(camera.position.length(), 0)
    network.dispose()
  })
}

