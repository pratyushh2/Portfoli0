import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    fs: {
      // Keep the installed Vite defaults as well as local design materials.
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '**/{references,private,private-documents,documents}/**', '**/*.{pdf,doc,docx,odt}',
      ],
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Keep Three's stable math and WebGL modules independently cacheable
        // when portfolio shaders change. The entry still defers both.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-core', test: /[/\\]three[/\\]build[/\\]three\.core\.js$/ },
            { name: 'three-webgl', test: /[/\\]three[/\\]build[/\\]three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
