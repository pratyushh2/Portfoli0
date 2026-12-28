import assert from 'node:assert/strict'
import './modules.mjs'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Vector3 } from 'three'

const { skillCategories } = await import('../src/data/skills.ts')
const { closedSkills, highlightedTechnology, revealCategory, setTechnology, toggleCategory } =
  await import('../src/scenes/Skills/interaction.ts')
const { edges, edgeBetween, layoutSkills, nodeCount, pickSkillNode, technologyNodes } =
  await import('../src/scenes/Skills/network.ts')
const { createSkillSignals, isSkillCategory } = await import('../src/scenes/Skills/signals.ts')
const { createSkillsScene } = await import('../src/scenes/Skills/scene.ts')

function viewAt(width, height, visualTop = 0.58, visualBottom = 0.89, quality = 'medium') {
  return { width, height, focal: height, ratio: 1, quality, mobile: width <= height || width <= 480, visualTop, visualBottom }
}

function anchorArrays() {
  return { anchors: new Float32Array(nodeCount * 3), style: new Float32Array(nodeCount * 2) }
}

function linkIds(path) {
  return path.slice(1).map((to, i) => edgeBetween(path[i], to))
}

test('verified technologies map to independent targets in their categories and cover every node', () => {
  const used = new Set()
  for (const { id, technologies } of skillCategories) {
    const targets = technologyNodes[id]
    assert.ok(isSkillCategory(id))
    assert.equal(targets.length, technologies.length)
    assert.equal(new Set(targets).size, targets.length)
    for (const node of targets) used.add(node)
  }
  assert.equal(used.size, nodeCount)
  assert.ok(!isSkillCategory('constructor'))
  assert.ok(!isSkillCategory(undefined))
  assert.equal(edges.length, 48)
  for (const [index, { from, to }] of edges.entries()) {
    assert.equal(edgeBetween(from, to), index)
    assert.equal(Math.floor(to / 4), 1 + Math.floor(from / 4))
  }
})

test('disclosure switches retain the selected technology within one category and reset it between categories', () => {
  let state = revealCategory(closedSkills, 'ai')
  assert.equal(state.open, 'ai')
  assert.equal(revealCategory(state, 'ai'), state)
  state = setTechnology(state, 'ai', 'selected', 0)
  state = setTechnology(state, 'ai', 'focused', 1)
  state = setTechnology(state, 'ai', 'hovered', 2)
  assert.equal(highlightedTechnology(state), 2)
  assert.equal(setTechnology(state, 'frontend', 'hovered', 0), state)
  state = setTechnology(state, 'ai', 'hovered', null)
  assert.equal(highlightedTechnology(state), 1)
  state = setTechnology(state, 'ai', 'focused', null)
  assert.equal(highlightedTechnology(state), 0)
  state = revealCategory(state, 'frontend')
  assert.equal(state.open, 'frontend')
  assert.equal(highlightedTechnology(state), null)
  assert.equal(toggleCategory(state, 'frontend'), closedSkills)
  state = toggleCategory(state, 'languages')
  assert.equal(state.open, 'languages')
  assert.equal(toggleCategory(state, 'languages'), closedSkills)
})

for (const view of [viewAt(1672, 941), viewAt(1000, 900), viewAt(844, 390), viewAt(320, 568, 0.62), viewAt(768, 1024)]) {
  test(`the ${view.width} by ${view.height} layout keeps every projection and hit target in the illustration region`, () => {
    const { anchors, style } = anchorArrays()
    layoutSkills(view, anchors, style)
    const snapshot = anchors.slice()
    const { width, height, mobile, visualTop, visualBottom } = view
    for (let id = 0; id < nodeCount; id++) {
      const [x, y, depth] = anchors.subarray(id * 3, id * 3 + 3)
      const [radius, glass] = style.subarray(id * 2, id * 2 + 2)
      assert.ok(Number.isFinite(depth) && depth > 0)
      assert.ok(glass === 0 || glass === 1)
      assert.ok(x - radius / width > (mobile ? 0.05 : 0.45))
      assert.ok(x + radius / width < 0.97)
      assert.ok(y - radius / height > (mobile ? visualTop : 0.26))
      assert.ok(y + radius / height < (mobile ? visualBottom : 0.8))
      assert.equal(pickSkillNode(view, anchors, style, x, y), id)
      if (id > 3) {
        assert.ok(x > anchors[(id - 4) * 3])
        assert.ok(y > anchors[(id - 4) * 3 + 1])
      }
      if (id % 4) assert.ok(y > anchors[(id - 1) * 3 + 1])
    }
    assert.equal(pickSkillNode(view, anchors, style, 0.025, 0.025), -1)
    layoutSkills(view, anchors, style)
    assert.deepEqual(anchors, snapshot)
  })
}

test('category signals branch, ripple together, visit separate deep clusters and advance sequentially', () => {
  const signals = createSkillSignals()
  const [aiFirst, aiMiddle] = linkIds([1, 6, 10, 15])
  const aiBranch = edgeBetween(6, 9)
  signals.update(0, false, 'ai')
  assert.ok(signals.strength[aiFirst] > 0)
  assert.equal(signals.strength[aiBranch], 0)
  signals.update(0.4, false, 'ai')
  assert.ok(signals.strength[aiMiddle] > signals.strength[aiBranch])
  assert.ok(signals.strength[aiBranch] > 0)

  signals.update(0, false, 'frontend')
  signals.update(0.2, false, 'frontend')
  const ripple = linkIds([3, 7, 11, 15])
  assert.ok(ripple.every(id => signals.head[id] === signals.head[ripple[0]]))
  assert.ok(ripple.every(id => signals.strength[id] > 0))
  assert.equal(signals.light[aiBranch], 0)

  const firstCluster = edgeBetween(0, 4)
  const secondCluster = edgeBetween(5, 9)
  signals.update(0, false, 'backend')
  assert.ok(signals.strength[firstCluster] > 0)
  assert.equal(signals.strength[secondCluster], 0)
  signals.update(0.59, false, 'backend')
  assert.ok(signals.strength[secondCluster] > signals.strength[firstCluster])

  const [first, second, third] = linkIds([2, 5, 9, 13])
  signals.update(0, false, 'languages')
  assert.ok(signals.strength[first] > 0)
  assert.equal(signals.strength[second], 0)
  signals.update(0.51, false, 'languages')
  assert.ok(signals.strength[second] > signals.strength[first])
  assert.equal(signals.strength[third], 0)
  signals.update(0.35, false, 'languages')
  assert.ok(signals.strength[third] > signals.strength[second])
})

test('idle rests, node selection sends outgoing and incoming waves, and reduced motion freezes highlights', () => {
  const signals = createSkillSignals()
  signals.update(2, false)
  assert.ok(signals.strength.every(value => value === 0))
  signals.update(2, false)
  assert.ok(signals.strength.some(value => value > 0))
  signals.update(2.2, false)
  assert.ok(signals.light.every(value => value === 0))

  const node = 6
  const outgoing = edgeBetween(node, 8)
  const incoming = edgeBetween(1, node)
  signals.update(0, false, undefined, node)
  signals.update(0.15, false, undefined, node)
  assert.equal(signals.nodes[node], 1)
  assert.ok(signals.head[outgoing] < 0.5)
  assert.ok(signals.head[incoming] > 0.5)
  signals.update(1, false, undefined, node)
  assert.equal(signals.strength[incoming], 0)
  signals.update(0, false, undefined, node, true)
  assert.ok(signals.strength[incoming] > 0)

  signals.update(0, true, 'ai', node)
  const staticLight = signals.light.slice()
  signals.update(20, true, 'ai', node)
  assert.deepEqual(signals.light, staticLight)
  assert.ok(staticLight.some(value => value > 0))
  assert.ok(signals.strength.every(value => value === 0))
  signals.reset()
  assert.ok(signals.nodes.every(value => value === 0))
})

test('scene follows DOM selection and pointer activation while fading geometry through the shared envelope', () => {
  const view = viewAt(1672, 941)
  const camera = new PerspectiveCamera(2 * Math.atan(0.5) * 180 / Math.PI, view.width / view.height, 0.08, 48)
  camera.position.z = -12
  camera.updateMatrixWorld()
  const attrs = new Set()
  const root = { dataset: {}, toggleAttribute: (key, on) => on ? attrs.add(key) : attrs.delete(key) }
  let scheduled = 0
  const chapter = createSkillsScene({ root, camera, stage: root, requestFrame: () => scheduled++ })
  chapter.scene.position.z = camera.position.z
  chapter.resize(view)
  const [shadows, wires, spheres] = chapter.scene.children
  const active = { active: true, reduced: true, opacity: 0.64, exit: 0, delta: 0, pointer: { inside: false } }
  const node = technologyNodes.ai[1]
  const [x, y] = chapter.anchors.subarray(node * 3, node * 3 + 2)
  const matrix = new Matrix4()
  spheres.getMatrixAt(node, matrix)
  chapter.scene.updateMatrixWorld()
  const projected = new Vector3().setFromMatrixPosition(matrix).applyMatrix4(spheres.matrixWorld).project(camera)
  assert.ok(Math.abs((projected.x + 1) / 2 - x) < 1e-6)
  assert.ok(Math.abs((1 - projected.y) / 2 - y) < 1e-6)

  chapter.click(x, y)
  assert.equal(scheduled, 0)
  root.dataset.skillsCategory = 'ai'
  root.dataset.skillsNode = String(node)
  chapter.update(active)
  const surface = spheres.geometry.getAttribute('aSurface')
  assert.equal(surface.getZ(node), 1)
  for (const mesh of chapter.scene.children) assert.equal(mesh.material.uniforms.uOpacity.value, active.opacity)
  chapter.update({ ...active, pointer: { x, y, inside: true } })
  assert.ok(attrs.has('data-skills-over-node'))
  const keyboardNode = technologyNodes.ai[2]
  root.dataset.skillsNode = String(keyboardNode)
  chapter.update({ ...active, pointer: { x, y, inside: true } })
  assert.equal(surface.getZ(keyboardNode), 1)
  chapter.update({ ...active, pointer: { x: x + 0.001, y, inside: true } })
  assert.equal(surface.getZ(node), 1)
  chapter.click(x, y)
  assert.equal(scheduled, 1)
  chapter.deactivate()
  assert.ok(!attrs.has('data-skills-over-node'))
  chapter.click(x, y)
  assert.equal(scheduled, 1)

  const exit = { ...active, active: false, reduced: false, exit: 0.75 }
  chapter.update(exit)
  assert.equal(surface.getZ(node), 0)
  assert.ok(surface.getY(node) > 0.5)
  assert.ok(wires.material.uniforms.uOpacity.value < spheres.material.uniforms.uOpacity.value)
  assert.ok(shadows.material.uniforms.uOpacity.value < spheres.material.uniforms.uOpacity.value)
  chapter.update({ ...exit, opacity: 0 })
  assert.equal(chapter.scene.visible, false)
  for (const mesh of chapter.scene.children) assert.equal(mesh.material.uniforms.uOpacity.value, 0)

  const original = spheres.geometry
  chapter.resize({ ...view, quality: 'low' })
  assert.ok(spheres.geometry.getAttribute('position').count < original.getAttribute('position').count)
  chapter.resize(view)
  assert.equal(spheres.geometry, original)
  chapter.dispose()
  assert.equal(chapter.scene.children.length, 0)
})
