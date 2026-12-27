import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const resolve = createRequire(import.meta.url).resolve
const notices = 'THIRD-PARTY.md'

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'chaos-lens:asset-licenses',
      apply: 'build',
      // Vite collects JS module licenses. CSS and font assets also ship with the dashboard.
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const file = bundle[notices]
          if (file?.type !== 'asset' || typeof file.source !== 'string')
            throw Error('Missing dashboard license report')
          for (const name of [
            'tailwindcss',
            '@fontsource-variable/inter',
            '@fontsource-variable/jetbrains-mono',
          ]) {
            const manifest = resolve(name + '/package.json')
            const { version, license } = JSON.parse(readFileSync(manifest, 'utf8'))
            const text = readFileSync(join(dirname(manifest), 'LICENSE'), 'utf8').trim()
            if (!text) throw Error('Empty license for ' + name)
            file.source += '\n## ' + name + ' - ' + version + ' (' + license + ')\n\n' + text + '\n'
          }
        },
      },
    },
  ],
  base: '/',
  build: { license: { fileName: notices } },
})
