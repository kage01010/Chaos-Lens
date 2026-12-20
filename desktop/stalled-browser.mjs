// Smoke fixture only. Launch the packaged browser and stall just the first tab.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const service = pathToFileURL(process.argv[2])
const { chromium } = await import(new URL('./runtime/node_modules/playwright/index.mjs', service))
const launch = chromium.launch.bind(chromium)
chromium.launch = async (options) => {
  const browser = await launch(options)
  browser.once('disconnected', () => writeFileSync('probe-closed', 'closed'))
  browser.newPage = () => {
    process.send({ probing: true })
    return new Promise(() => {})
  }
  return browser
}
await import(service)
