import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

// Resolve the project's extensionless TypeScript imports and Vite raw shader imports.
// These tests exercise Three math and geometry without a browser or a GL context.
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/') && specifier.startsWith('.') && !specifier.endsWith('?raw') && !specifier.endsWith('.ts')) {
      specifier += '.ts'
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (!url.endsWith('.glsl?raw')) return next(url, context)
    const glsl = readFileSync(new URL(url), 'utf8')
    return { format: 'module', source: 'export default ' + JSON.stringify(glsl), shortCircuit: true }
  },
})

