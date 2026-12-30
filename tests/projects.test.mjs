import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import './modules.mjs'

const { projects, filingExample } = await import('../src/data/projects.ts')
const { regions, sampleSignal, spectrum, waveform, windows, windowSize } = await import('../src/scenes/Projects/signal.ts')

test('the owner’s two projects and the traceable filing example', () => {
  assert.deepEqual(projects.map(p => p.title), ['Filing Intelligence Platform', 'SYNAPS'])
  assert.equal(filingExample.answer, '52 weeks [1]')
  assert.ok(filingExample.url.includes(encodeURIComponent(filingExample.excerpt)))
  assert.equal(new URL(filingExample.url).hostname, 'www.sec.gov')
  assert.ok(filingExample.excerpt.includes(filingExample.answer.split(' [')[0]))
  assert.deepEqual(projects.flatMap(project => project.links.map(link => link.url)), [
    'https://github.com/pratyushh2/Filing-Intelligence-Platform',
    'https://github.com/pratyushh2/SYNAPS',
    'https://synapsintelligence.netlify.app/',
  ])
})

test('project discovery has no hover handlers, renderer, modal, internal scroll or frame loop', () => {
  const read = file => readFileSync(new URL('../src/scenes/Projects/' + file, import.meta.url), 'utf8')
  const source = ['index.tsx', 'FilingDemo.tsx', 'SignalDemo.tsx'].map(read).join('\n')
  assert.doesNotMatch(source, /on(?:Mouse|Pointer)\w+|<dialog|<canvas|requestAnimationFrame|addEventListener|from ['"]three/)
  const css = read('projects.css')
  assert.doesNotMatch(css, /scroll-snap|overflow(?:-y)?\s*:\s*(?:scroll|auto)|visibility:\s*hidden|display:\s*none/)
  assert.match(css, /prefers-reduced-motion:\s*no-preference/)
  for (const number of ['01', '02']) assert.ok(css.includes('var(--project-' + number + ', 1)'))
})

test('the plotted waveform is continuous across thirds and stays inside its SVG', () => {
  const points = waveform.slice(1).split(' ').map(pair => pair.split(',').map(Number))
  assert.equal(points.length, windowSize * windows.length + 1)
  for (const [i, [x, y]] of points.entries()) {
    assert.equal(x, 576 * i / (points.length - 1))
    assert.ok(y > 0 && y < 160)
    assert.ok(Math.abs((80 - y) / 75 - sampleSignal(i)) < 0.001)
    if (i % windowSize === 0) assert.equal(y, 80)
  }
})

test('a known tone has the correct amplitude and bin, with no DC leakage', () => {
  const known = Float64Array.from({ length: windowSize }, (_, n) =>
    1.25 + 0.4 * Math.sin(2 * Math.PI * 7 * n / windowSize))
  const levels = spectrum(known)
  levels.forEach((value, index) => assert.ok(Math.abs(value - (index === 6 ? 0.4 : 0)) < 1e-10))
})

test('each selection updates the actual spectrum, accent and reply from its own samples', () => {
  assert.equal(regions.length, 3)
  assert.equal(new Set(regions.map(region => region.bars)).size, 3)
  regions.forEach(({ label, bars, strongest, explanation }, index) => {
    const values = Float64Array.from({ length: windowSize }, (_, i) => sampleSignal(index * windowSize + i))
    const levels = spectrum(values)
    const peak = levels.indexOf(Math.max(...levels))
    assert.equal(peak + 1, [4, 9, 14][index])
    const columns = [...bars.matchAll(/M(\d+),80v-([\d.]+)/g)]
    assert.equal(columns.length, levels.length)
    assert.equal(columns[peak][0], strongest)
    for (const [i, [, x, height]] of columns.entries()) {
      assert.equal(Number(x), 10 * i + 5)
      assert.ok(Number(height) > 0 && Number(height) < 80)
      assert.ok(Math.abs(Math.max(1.5, levels[i] * 146) - Number(height)) < 0.006)
    }
    assert.ok(explanation.includes(label.toLowerCase()))
    assert.ok(explanation.includes((peak + 1) + ' cycles'))
  })
})
