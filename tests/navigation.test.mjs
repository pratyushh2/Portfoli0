import { test } from 'node:test'
import assert from 'node:assert/strict'
import './modules.mjs'

const { createHeroTimeline } = await import('../src/scenes/Hero/heroTimeline.ts')
const { sceneIds, measureJourney, remapOffset, sampleJourney, createJourneyState } = await import('../src/scenes/journey.ts')

// Minimal event and layout fixtures. No browser, document rendering, or GL.
function navigation(t, hash, reduced = false) {
  let focus
  class Item extends EventTarget {
    style = { setProperty(k, v) { this[k] = v }, removeProperty(k) { delete this[k] } }
    attrs = new Map()
    dataset = {}
    nodes = new Map()
    classList = { remove() {} }
    inert = true
    offsetHeight = 100
    focus() { focus = this }
    setAttribute(key, value) { this.attrs.set(key, value) }
    removeAttribute(key) { this.attrs.delete(key) }
    toggleAttribute(key, on) { if (on) this.setAttribute(key, ''); else this.removeAttribute(key) }
    querySelector(key) {
      if (!this.nodes.has(key)) this.nodes.set(key, new Item())
      return this.nodes.get(key)
    }
    querySelectorAll(key) { return key.endsWith('nav a') ? links : [signal] }
    animate() { return { cancel() {} } }
    closest() { return this }
  }
  const track = new Item()
  const hero = new Item()
  const signal = new Item()
  const links = ['projects', 'about', 'contact'].map(id => Object.assign(new Item(), { hash: '#' + id }))
  const media = Object.assign(new EventTarget(), { matches: reduced })
  const scrolls = []
  const listeners = new Map()
  globalThis.Element = Item
  globalThis.getComputedStyle = () => ({ lineHeight: '20px' })
  globalThis.location = { hash }
  globalThis.history = { pushState(_, __, hash) { location.hash = hash } }
  globalThis.window = Object.assign(new EventTarget(), {
    innerHeight: 900, innerWidth: 1440, scrollY: 0, matchMedia: () => media,
    scrollTo(input) { this.scrollY = input.top; scrolls.push(input) },
  })
  track.getBoundingClientRect = () => ({ top: -window.scrollY })
  hero.parentElement = track
  hero.offsetHeight = 900
  hero.addEventListener = (key, listener) => listeners.set(key, listener)
  hero.removeEventListener = key => listeners.delete(key)
  const timeline = createHeroTimeline(hero, new Item())
  const node = query => hero.querySelector(query)
  const chapter = id => node('[data-chapter="' + id + '"]')
  const marker = id => parseFloat(track.querySelector('#' + id).style.top)
  function navigate(id, keyboard = false) {
    let prevented = false
    listeners.get('click')({
      target: Object.assign(new Item(), { hash: '#' + id }),
      button: 0, detail: keyboard ? 0 : 1, preventDefault() { prevented = true },
    })
    assert.ok(prevented)
    timeline.scroll()
  }
  t.after(() => {
    timeline.dispose()
    for (const name of ['Element', 'getComputedStyle', 'location', 'history', 'window']) delete globalThis[name]
  })
  return { timeline, chapter, marker, links, signal, hero, media, scrolls, navigate, node, focus: () => focus }
}

test('direct load, fragment changes and keyboard navigation synchronize chapter controls, nav and focus', t => {
  const nav = navigation(t, '#skills')
  const { timeline, links, marker, node, chapter } = nav
  assert.equal(window.scrollY, marker('skills'))
  assert.equal(timeline.state.active, 'skills')
  timeline.attach()
  let leaves = 0
  chapter('skills').addEventListener('chapterleave', () => leaves++)
  for (const id of ['projects', 'about', 'education', 'skills', 'contact']) {
    nav.navigate(id, true)
    assert.equal(window.scrollY, marker(id))
    assert.equal(location.hash, '#' + id)
    assert.equal(timeline.state.active, id)
    assert.equal(nav.hero.dataset.scene, id)
    assert.equal(node('[data-scene]').textContent, '0' + (sceneIds.indexOf(id) + 1) + ' / 06')
    assert.equal(node('[data-scroll-cue]').hidden, id === 'contact')
    assert.equal(node('[data-restart]').hidden, id !== 'contact')
    assert.equal(node('.hero-copy').inert, true)
    assert.equal(node('.about-copy').inert, id !== 'about')
    for (const key of sceneIds.slice(2)) {
      assert.equal(chapter(key).inert, id !== key)
      assert.equal(chapter(key).attrs.has('data-active'), id === key)
    }
    for (const link of links) assert.equal(link.attrs.has('aria-current'), link.hash === '#' + id)
    const title = id === 'about' ? node('#about-title') : node('[data-chapter="' + id + '"] h2')
    assert.equal(nav.focus(), title)
  }
  assert.equal(leaves, 2)
  location.hash = '#about'
  window.dispatchEvent(new Event('hashchange'))
  assert.equal(timeline.state.active, 'about')
  assert.equal(window.scrollY, marker('about'))
  timeline.dispose()
  location.hash = '#hero'
  window.dispatchEvent(new Event('hashchange'))
  assert.equal(timeline.state.active, 'about')
})

test('Back to start goes directly to Hero and normal native input can interrupt its handoff', t => {
  const { timeline, navigate, node, focus, scrolls } = navigation(t, '#contact')
  timeline.attach()
  navigate('hero', true)
  assert.deepEqual(scrolls.at(-1), { top: 0, behavior: 'instant' })
  assert.equal(timeline.returning, true)
  for (let i = 0; i < 10; i++) {
    timeline.advanceReturn(0.1)
    assert.ok(['hero', 'contact'].includes(timeline.state.active))
  }
  assert.equal(timeline.returning, false)
  assert.equal(timeline.state.active, 'hero')
  assert.equal(node('.hero-copy').inert, false)
  assert.equal(node('.hero-actions').inert, false)
  assert.equal(focus(), node('#hero-name'))
  assert.equal(node('.hero-name').style.maskImage, '')
  navigate('contact')
  navigate('hero')
  timeline.advanceReturn(0.11)
  window.scrollY = 70
  timeline.scroll()
  assert.equal(timeline.returning, false)
  assert.ok(timeline.progress > 0)
  assert.equal(timeline.state.contact.opacity, 0)
})

test('reduced motion and WebGL failure preserve the chapter, reading positions and HTML actions', t => {
  const { timeline, navigate, media, marker, hero, signal, chapter, scrolls } = navigation(t, '#education')
  timeline.attach()
  media.matches = true
  media.dispatchEvent(new Event('change'))
  assert.equal(timeline.state.active, 'education')
  assert.equal(window.scrollY, marker('education'))
  navigate('contact')
  navigate('hero')
  assert.equal(timeline.returning, false)
  assert.equal(scrolls.at(-1).behavior, 'instant')
  navigate('projects')
  media.matches = false
  media.dispatchEvent(new Event('change'))
  assert.equal(timeline.state.active, 'projects')
  timeline.fallback()
  assert.equal(window.scrollY, marker('projects'))
  assert.equal(chapter('projects').inert, false)
  assert.equal(signal.disabled, true)
  assert.ok('noNetwork' in hero.dataset)
  window.scrollY = marker('skills')
  window.dispatchEvent(new Event('scroll'))
  assert.equal(chapter('skills').inert, false)
  navigate('contact')
  assert.equal(chapter('contact').inert, false)
  assert.equal(scrolls.at(-1).behavior, 'instant')
  timeline.attach()
  timeline.resize()
  assert.equal(signal.disabled, false)
  assert.equal('noNetwork' in hero.dataset, false)
  assert.equal(window.scrollY, marker('contact'))
  assert.equal(timeline.state.active, 'contact')
})

test('rotation preserves the progress of the current scene across compact layout changes', () => {
  const desktop = measureJourney(1080, false, false)
  const portrait = measureJourney(568, true, false)
  for (let i = 0; i <= 300; i++) {
    const y = desktop.distance * i / 300
    const state = sampleJourney(desktop, y, createJourneyState())
    const compactY = remapOffset(desktop, portrait, y, state.active)
    const compact = sampleJourney(portrait, compactY, createJourneyState())
    assert.equal(state.active, compact.active)
    assert.ok(Math.abs(state.hero - compact.hero) < 0.001)
    assert.ok(Math.abs(state.about - compact.about) < 0.001)
    for (const id of sceneIds.slice(2)) assert.ok(Math.abs(state[id].progress - compact[id].progress) < 0.001)
  }
})

