import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

// Compile the actual React entry for semantic checks. No browser, layout,
// network requests or renderer initialization are needed for this fixture.
const hooks = registerHooks({
  resolve(id, context, next) {
    if (id.startsWith('.') && context.parentURL?.includes('/src/')) {
      for (const suffix of ['', '.ts', '.tsx', '/index.tsx']) {
        const url = new URL(id + suffix, context.parentURL)
        if (/\.(ts|tsx|css)$/.test(url.pathname) && existsSync(url)) {
          return { url: url.href, shortCircuit: true }
        }
      }
    }
    return next(id, context)
  },
  load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    if (!url.endsWith('.tsx')) return next(url, context)
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    })
    return { format: 'module', source: outputText, shortCircuit: true }
  },
})
const { Hero } = await import('../src/scenes/Hero/index.tsx')
const { contact } = await import('../src/data/contact.ts')
const { projects, filingExample } = await import('../src/data/projects.ts')
hooks.deregister()
const markup = renderToStaticMarkup(createElement(Hero))

test('one decorative canvas accompanies six unique scene anchors and semantic scene headings', () => {
  assert.equal((markup.match(/<canvas /g) ?? []).length, 1)
  assert.ok(markup.includes('<canvas class="hero-vortex" aria-hidden="true"'))
  assert.equal((markup.match(/<h1 /g) ?? []).length, 1)
  assert.equal((markup.match(/<img\b|<video\b|<iframe\b/g) ?? []).length, 0)
  for (const id of ['hero', 'about', 'skills', 'projects', 'education', 'contact']) {
    assert.ok(markup.includes('class="scene-anchor" id="' + id + '"'))
    if (id !== 'hero') assert.ok(markup.includes('aria-labelledby="' + id + '-title"'))
  }
  for (const id of ['skills', 'projects', 'education', 'contact']) {
    assert.ok(markup.includes('data-chapter="' + id + '"'))
  }
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
  const unique = new Set(ids)
  assert.equal(unique.size, ids.length)
  for (const [, reference] of markup.matchAll(/\b(?:aria-controls|aria-labelledby|aria-describedby)="([^"]+)"/g)) {
    assert.ok(unique.has(reference), reference)
  }
  assert.doesNotMatch(markup, /<dialog|aria-haspopup="dialog"/)
  assert.ok(markup.includes('data-restart="true"') || markup.includes('data-restart=""'))
})

test('each article has its own heading, contribution, source links and accessible demonstration', () => {
  const articles = [...markup.matchAll(/<article [\s\S]*?<\/article>/g)].map(match => match[0])
  assert.equal(articles.length, 2)
  for (const [index, project] of projects.entries()) {
    const article = articles[index]
    assert.ok(article.includes('data-project="' + project.id + '"'))
    assert.ok(article.includes('<h3 id="' + project.id + '-title">'))
    assert.ok(article.includes(project.description))
    assert.ok(article.includes(project.contribution))
    assert.ok(article.includes('data-demo='))
    for (const item of project.stack) assert.ok(article.includes('>' + item + '</li>'))
    for (const { url, title } of project.links) {
      assert.ok(article.includes('href="' + url + '"'))
      assert.ok(article.includes('aria-label="' + title + ' for ' + project.title + '"'))
    }
  }
  assert.ok(articles[0].includes(filingExample.url))
  assert.ok(articles[0].includes('aria-controls="filing-passage"'))
  assert.equal(articles[1].match(/type="radio"/g)?.length, 3)
  assert.ok(articles[1].includes('aria-live="polite"'))
})

test('the public contact links, Work, home and the two résumé actions use the approved destinations', () => {
  const destinations = [...markup.matchAll(/\bhref="([^"]+)"/g)].map(m => m[1])
  assert.equal(destinations.filter(href => href === '#projects').length, 2)
  assert.equal(destinations.filter(href => href === '#hero').length, 2)
  assert.ok(destinations.includes('#contact') && destinations.includes('#about'))
  assert.ok(destinations.includes('#skills') && destinations.includes('#education'))
  assert.match(markup, /<h2 id="contact-title"[^>]*>Let(?:&#x27;|')s build <br\/>something\.<\/h2>/)
  assert.ok(destinations.includes(contact.github) && destinations.includes(contact.linkedin))
  assert.ok(destinations.includes('mailto:' + contact.email))
  assert.equal(contact.resume, 'https://canva.link/5t76hhen7lmvuw4')
  assert.equal(destinations.filter(href => href === contact.resume).length, 2)
  assert.ok(destinations.every(href => /^(?:#|https:\/\/|mailto:)/.test(href)))
  assert.ok(!/tel:|file:|references\/|\.pdf\b/i.test(markup))
  assert.ok(markup.includes('aria-label="Copy email address"'))
})

