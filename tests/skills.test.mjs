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
const { createSkillMorph, retrievalEdges, skillForms } = await import('../src/scenes/Skills/forms.ts')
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
  assert.deepEqual(skillCategories.map(category => category.label),
    ['AI & Retrieval', 'Frontend', 'Backend & Data', 'Languages & Tools'])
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

test('the retrieval cluster prunes long wires and keeps both signal branches connected', () => {
  const points = skillForms.ai
  for (let source = 0; source < 12; source++) {
    const [x, y, z] = points[source]
    const distance = id => {
      const [u, v, w] = points[edges[id].to]
      return Math.hypot(x - u, y - v, (z - w) * 82)
    }
    const outgoing = edges.flatMap(({ from }, id) => source === from ? [id] : [])
    const selected = outgoing.filter(id => retrievalEdges[id])
    assert.equal(selected.length, 2)
    assert.ok(Math.max(...selected.map(distance)) <= Math.min(...outgoing.filter(id => !retrievalEdges[id]).map(distance)))
  }
  for (const id of [...linkIds([1, 6, 10, 15]), ...linkIds([6, 9, 14])]) assert.equal(retrievalEdges[id], 1)
})

test('category poses retarget continuously, settle once and return to the network on rapid departure', () => {
  const morph = createSkillMorph()
  assert.equal(morph.update(undefined, 0, false, 0), false)
  morph.update('frontend', 0.2, false, 0)
  assert.equal(morph.weights.frontend, 0.5)
  morph.update('backend', 0, false, 0)
  assert.equal(morph.weights.frontend, 0.5)
  morph.update('backend', 0.2, false, 0)
  assert.equal(morph.weights.frontend, 0.25)
  assert.equal(morph.weights.backend, 0.5)
  morph.update('languages', 0, true, 0)
  assert.deepEqual(morph.weights, { ai: 0, frontend: 0, backend: 0, languages: 1 })
  assert.equal(morph.update('languages', 0.1, false, 0), false)
  morph.update(undefined, 0, false, 0.4)
  assert.equal(Object.values(morph.weights).reduce((sum, weight) => sum + weight), 0)
})

test('all four shapes share one mesh, preserve handoff data and expose each technology on desktop and mobile', () => {
  const root = { dataset: {}, toggleAttribute() {} }
  const chapter = createSkillsScene({ root, requestFrame() {} })
  const [shadows, wires, forms] = chapter.scene.children
  const frame = { active: true, reduced: true, enter: 1, exit: 0, delta: 0, opacity: 1, pointer: { inside: false } }
  const matrix = new Matrix4()
  const vertex = new Vector3()
  const resources = new Set([forms.material, wires.material, shadows.material, forms.geometry, wires.geometry, shadows.geometry])
  for (const view of [viewAt(1920, 1080), viewAt(1280, 720), viewAt(768, 1024), viewAt(320, 568, 0.64)]) {
    chapter.resize(view)
    chapter.update(frame)
    const { width, height, focal, mobile, visualTop, visualBottom } = view
    const anchors = chapter.anchors.slice()
    const styles = chapter.nodeStyle.slice()
    const resting = forms.instanceMatrix.array.slice()
    const geometry = forms.geometry
    resources.add(geometry)
    const vertices = geometry.getAttribute('aEdge')
    const surface = geometry.getAttribute('aSurface')
    for (const { id } of skillCategories) {
      root.dataset.skillsCategory = id
      for (const target of technologyNodes[id]) {
        root.dataset.skillsNode = String(target)
        chapter.update(frame)
        forms.getMatrixAt(target, matrix)
        assert.ok(matrix.determinant() > 0)
        assert.equal(surface.getZ(target), 1)
      }
      assert.equal(geometry, forms.geometry)
      assert.equal(shadows.visible, false)
      assert.equal(wires.visible, id === 'ai')
      const version = forms.instanceMatrix.version
      chapter.update({ ...frame, reduced: false, delta: 0.1 })
      assert.equal(forms.instanceMatrix.version, version)
      assert.deepEqual(chapter.anchors, anchors)
      assert.deepEqual(chapter.nodeStyle, styles)
      for (let node = 0; node < nodeCount; node++) {
        forms.getMatrixAt(node, matrix)
        const visible = id === 'ai' || technologyNodes[id].includes(node)
        assert.equal(matrix.determinant() > 0, visible)
        if (!visible) continue
        // Conservative outer shell, before bevels. No browser or GPU required.
        for (let i = 0; i < vertices.count; i++) {
          vertex.fromBufferAttribute(vertices, i)
          if (id === 'ai') vertex.normalize()
          vertex.applyMatrix4(matrix)
          const x = 0.5 - vertex.x * focal / (vertex.z * width)
          const y = 0.5 + vertex.y * focal / (vertex.z * height)
          assert.ok(x > (mobile ? 0.05 : 0.45) && x < 0.97, id)
          assert.ok(y > (mobile ? visualTop : 0.26) && y < (mobile ? visualBottom : 0.8), id)
        }
      }
    }
    delete root.dataset.skillsCategory
    delete root.dataset.skillsNode
    chapter.update({ ...frame, active: false, exit: 0.58, reduced: false })
    assert.deepEqual(forms.instanceMatrix.array, resting)
    assert.ok(wires.visible)
  }
  for (const resource of resources) resource.addEventListener('dispose', () => resources.delete(resource))
  chapter.dispose()
  assert.equal(resources.size, 0)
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

test('Skills sleeps between pulses, wakes on input and clears scheduled work on leave or disposal', () => {
  let id = 0
  let wakes = 0
  const timers = new Map()
  const host = {
    getComputedStyle() { return { getPropertyValue() { return '' } } },
    setTimeout(fn, ms) { timers.set(++id, { fn, ms }); return id },
    clearTimeout(timer) { timers.delete(timer) },
  }
  const root = { dataset: {}, toggleAttribute() {}, ownerDocument: { defaultView: host } }
  const scene = createSkillsScene({ root, requestFrame() { wakes++ } })
  scene.resize(viewAt(1440, 900))
  const frame = { active: true, reduced: false, enter: 1, opacity: 1, exit: 0, delta: 0, pointer: { inside: false } }
  const draw = (delta = 0) => scene.update({ ...frame, delta })
  const pulse = () => {
    assert.equal(timers.size, 1)
    const [key, timer] = timers.entries().next().value
    timers.delete(key)
    timer.fn()
    draw()
    assert.equal(scene.needsAnimation(), true)
  }
  draw()
  assert.equal(scene.needsAnimation(), false)
  assert.equal(timers.size, 1)
  assert.equal(timers.get(1).ms, 3700)
  for (let i = 0; i < 30; i++) draw()
  assert.equal(id, 1)
  pulse()
  assert.equal(wakes, 1)
  const light = scene.scene.children[1].geometry.getAttribute('aSignal')
  assert.ok(light.array.some((value, i) => i % 4 === 2 && value > 0))
  for (let i = 0; i < 17; i++) draw(0.1)
  assert.equal(scene.needsAnimation(), false)
  assert.equal(timers.size, 1)
  root.dataset.skillsCategory = 'frontend'
  draw()
  assert.equal(timers.size, 0)
  assert.equal(scene.needsAnimation(), true)
  for (let i = 0; i < 20; i++) draw(0.1)
  assert.equal(scene.needsAnimation(), false)
  pulse()
  assert.equal(wakes, 2)
  delete root.dataset.skillsCategory
  root.dataset.skillsNode = '5'
  for (let i = 0; i < 17; i++) draw(0.1)
  assert.equal(scene.needsAnimation(), false)
  assert.equal(timers.size, 0)
  delete root.dataset.skillsNode
  draw()
  assert.equal(timers.size, 1)
  scene.deactivate()
  assert.equal(timers.size, 0)
  scene.update({ ...frame, reduced: true })
  assert.equal(timers.size, 0)
  draw()
  assert.equal(timers.size, 1)
  scene.dispose()
  assert.equal(timers.size, 0)
})
