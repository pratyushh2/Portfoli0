import test from 'node:test'
import assert from 'node:assert/strict'
import './modules.mjs'

const { cities, landIntervals, mapAspect, mapBounds, project } =
  await import('../src/scenes/Education/projection.ts')
const { createEducationScene, travel } = await import('../src/scenes/Education/scene.ts')

function view(width = 1672, height = 941, quality = 'high') {
  return { width, height, quality, ratio: 1.25, focal: height, mobile: width <= 480 || width <= height,
    visualTop: 0.57, visualBottom: 0.89 }
}

function create(layout = view()) {
  const styles = new Map()
  const root = { dataset: {}, style: {
    setProperty: (key, value) => styles.set(key, value), removeProperty: key => styles.delete(key),
  } }
  const chapter = createEducationScene({ root })
  chapter.resize(layout)
  const map = chapter.scene.children[0]
  return { chapter, map, root, styles, uniforms: map.material.uniforms }
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-5, actual + ' vs ' + expected)
}

function isLand(x, y) {
  const cuts = landIntervals(y)
  return cuts.some((left, i) => i % 2 === 0 && x >= left && x <= cuts[i + 1])
}

test('the common mainland projection includes both verified coordinates and excludes adjacent waters and Sri Lanka', () => {
  const [school, university] = cities
  assert.equal(school.city, 'Chennai')
  assert.equal(university.city, 'Amaravati')
  for (const [city, expected] of [[school, project(80.27, 13.08)], [university, project(80.36, 16.57)]]) {
    near(city.x, expected.x)
    near(city.y, expected.y)
    assert.ok(isLand(city.x, city.y))
  }
  assert.ok(university.x > school.x && university.y < school.y)
  for (const [lon, lat] of [[73, 12], [82, 14], [80.4, 9]]) {
    const water = project(lon, lat)
    assert.equal(isLand(water.x, water.y), false)
  }
})

test('responsive bounds and projected city pixels match the DOM and stay clear of copy', () => {
  for (const layout of [view(), view(320, 480), view(844, 390), view(768, 1024)]) {
    const { width, height, mobile, visualTop, visualBottom } = layout
    const { x, y, w, h } = mapBounds(layout)
    near(w / h, mapAspect)
    assert.ok(x >= (mobile ? 0 : 0.45 * width) && x + w <= width)
    assert.ok(y >= (mobile ? visualTop * height : 0) - 1e-5)
    assert.ok(y + h <= (mobile ? visualBottom : 1) * height + 1e-5)
    const { chapter, uniforms, styles } = create(layout)
    for (const [name, value] of Object.entries({ x, y, w, h })) {
      near(parseFloat(styles.get('--map-' + name)), value)
    }
    cities.forEach((city, i) => {
      const pixel = i === 0 ? uniforms.uStart.value : uniforms.uEnd.value
      near(pixel.x, x + city.x * w)
      near(pixel.y, y + city.y * h)
      assert.ok(pixel.x + 95 < width)
    })
    chapter.dispose()
  }
})

test('all land samples align with stable transition anchors and exclude the travelling cluster', () => {
  const layout = view()
  const { x, y, w, h } = mapBounds(layout)
  const { chapter, map } = create(layout)
  const { anchors } = chapter
  const { position, aStyle } = map.geometry.attributes
  assert.ok(anchors.length / 3 > 2000)
  assert.ok(position.count > anchors.length / 3)
  for (let i = 0; i < position.count; i++) {
    if (i >= anchors.length / 3) {
      assert.ok(aStyle.getZ(i) >= 0)
      continue
    }
    assert.equal(aStyle.getZ(i), -1)
    const u = anchors[i * 3]
    const v = anchors[i * 3 + 1]
    const depth = anchors[i * 3 + 2]
    assert.ok(depth > 0)
    assert.ok(isLand((u * layout.width - x) / w, (v * layout.height - y) / h))
    near(-position.getZ(i), depth)
    near(position.getX(i) * layout.focal / depth / layout.width + 0.5, u)
    near(0.5 - position.getY(i) * layout.focal / depth / layout.height, v)
  }
  chapter.resize(view(1672, 941, 'low'))
  assert.ok(chapter.anchors.length < anchors.length)
  chapter.resize(layout)
  assert.deepEqual(chapter.anchors, anchors)
  chapter.dispose()
})

test('scroll reverses exactly, input affects only the active map and reduced motion removes travel and displacement', () => {
  const { chapter, uniforms, root } = create()
  const frame = { progress: 0, active: true, reduced: false, opacity: 0.73, delta: 0.1,
    pointer: { x: 0.7, y: 0.4, inside: true, speed: 400 } }
  root.dataset.city = 'Amaravati'
  const { anchors } = chapter
  for (const [p, t] of [[0.2, 0], [0.4, 0], [0.525, 0.5], [0.65, 1], [1, 1], [0.525, 0.5], [0.3, 0]]) {
    near(travel(p), t)
    chapter.update({ ...frame, progress: p })
    near(uniforms.uTravel.value, t)
    assert.equal(uniforms.uSelection.value, 1)
    assert.equal(uniforms.uOpacity.value, frame.opacity)
    assert.equal(chapter.anchors, anchors)
  }
  const strength = uniforms.uPointer.value.z
  assert.ok(strength > 0)
  chapter.update({ ...frame, active: false })
  assert.ok(uniforms.uPointer.value.z < strength)
  assert.equal(uniforms.uSelection.value, -1)
  root.dataset.city = 'Chennai'
  chapter.update({ ...frame, reduced: true, progress: 0.55 })
  assert.equal(uniforms.uPointer.value.z, 0)
  assert.equal(uniforms.uTravel.value, 0)
  assert.equal(uniforms.uJourney.value, false)
  assert.equal(uniforms.uArticleEdge.value, 0)
  chapter.update({ ...frame, projectBottom: 0.35 })
  assert.equal(uniforms.uJourney.value, true)
  assert.equal(uniforms.uArticleEdge.value, 0.35)
  assert.equal(uniforms.uSelection.value, 0)
  chapter.deactivate()
  assert.equal(uniforms.uSelection.value, -1)
  chapter.dispose()
})

test('replacing geometry and unloading free the buffers, shader and CSS bounds', () => {
  const { chapter, map, styles } = create()
  const freed = []
  const watch = thing => thing.addEventListener('dispose', event => freed.push(event.target))
  const old = map.geometry
  watch(old)
  watch(map.material)
  chapter.resize(view(320, 568))
  assert.deepEqual(freed, [old])
  watch(map.geometry)
  chapter.dispose()
  assert.deepEqual(freed, [old, map.geometry, map.material])
  assert.equal(styles.size, 0)
  assert.equal(chapter.scene.children.length, 0)
})
