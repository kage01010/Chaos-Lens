import { build, Platform } from 'electron-builder'
import { chromium } from 'playwright'
import fs from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const root = dirname(fileURLToPath(import.meta.url))
process.chdir(root)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(pathToFileURL(resolve('../apps/dashboard/public/lens.svg')).href)
  const layers = []
  for (const n of [16, 32, 48, 64, 128, 256, 512]) {
    await page.setViewportSize({ width: n, height: n })
    const png = await page.screenshot({ omitBackground: true })
    if (n === 512) fs.writeFileSync('icon.png', png)
    else layers.push({ n, png })
  }
  const head = Buffer.alloc(6 + 16 * layers.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(layers.length, 4)
  let offset = head.length
  for (const [i, { n, png }] of layers.entries()) {
    const p = 6 + 16 * i
    head[p] = head[p + 1] = n % 256
    head.writeUInt16LE(1, p + 4)
    head.writeUInt16LE(32, p + 6)
    head.writeUInt32LE(png.length, p + 8)
    head.writeUInt32LE(offset, p + 12)
    offset += png.length
  }
  fs.writeFileSync('icon.ico', Buffer.concat([head, ...layers.map((l) => l.png)]))
} finally {
  await browser.close()
}
const dest = 'dist/resources'
const manifest = (dir) => JSON.parse(fs.readFileSync(dir + '/package.json', 'utf8'))
if (
  JSON.stringify(manifest('../dist/package').dependencies) !==
    JSON.stringify(manifest('runtime').dependencies) ||
  manifest('../dist/package').version !== manifest('.').version
)
  throw Error('Update runtime lock or desktop version')
fs.rmSync(dest, { recursive: true, force: true })
for (const [src, target] of [
  ['runtime/node_modules', 'runtime/node_modules'],
  ['../dist/package', 'runtime/chaos-lens'],
  ['service.mjs', 'service.mjs'],
])
  fs.cpSync(src, dest + '/' + target, { recursive: true, filter: (file) => !file.endsWith('.bin') })
const platform =
  process.platform === 'win32'
    ? Platform.WINDOWS
    : process.platform === 'darwin'
      ? Platform.MAC
      : Platform.LINUX
await build({
  publish: 'never',
  targets: platform.createTarget(process.argv.includes('--dir') ? ['dir'] : undefined),
  config: {
    forceCodeSigning: process.env.CHAOS_LENS_REQUIRE_SIGNING === '1',
    appId: 'org.chaoslens.desktop',
    productName: 'Chaos Lens',
    directories: { output: 'dist/build' },
    electronDist: dirname(require('electron')).replace(
      /[/\\]Electron\.app[/\\]Contents[/\\]MacOS$/,
      '',
    ),
    files: ['main.cjs', 'preload.cjs', 'icon.png', 'loading.html'],
    extraResources: [{ from: dest, to: '.' }],
    npmRebuild: false,
    win: { icon: 'icon.ico', target: ['nsis'] },
    nsis: {
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      createStartMenuShortcut: true,
      createDesktopShortcut: true,
      deleteAppDataOnUninstall: false,
      artifactName: 'Chaos-Lens-Setup-${version}-${arch}.${ext}',
    },
    mac: { target: 'dmg', category: 'public.app-category.developer-tools', icon: 'icon.png' },
    linux: { target: 'AppImage', category: 'Development', icon: 'icon.png' },
  },
})
