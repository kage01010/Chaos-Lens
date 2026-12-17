// Record the shipped local workflows. Run from the repository after pnpm build.
import { chromium } from 'playwright'
import { dashboard } from '../apps/server/index.ts'
import { store } from '../packages/storage/index.ts'
import { settings } from '../packages/engine/settings.ts'
import { experiment } from '../packages/engine/index.ts'
import { preset } from '../packages/scenarios/index.ts'
import { mkdtempSync, rmSync, mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const scratch = mkdtempSync(join(tmpdir(), 'lens-walkthrough-'))
const dir = resolve('artifacts/demo')
mkdirSync(dir, { recursive: true })
const db = store(scratch)
const server = await dashboard(db, 0, settings.parse({ directory: scratch }), {
  preferences: join(scratch, 'settings.json'),
})
const browser = await chromium.launch()
try {
  const scenario = preset('interrupted-save')
  for (const mode of ['buggy', 'corrected']) {
    const r = await experiment(scenario, mode, { store: db })
    assert.equal(r.state, 'COMPLETED')
    assert.equal(
      r.checks.every((c) => c.pass),
      mode === 'corrected',
    )
  }
  const viewport = { width: 1440, height: 1000 }
  const ctx = await browser.newContext({
    viewport,
    colorScheme: 'light',
    recordVideo: { dir: scratch, size: viewport },
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(13000)
  const video = p.video()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const click = (name) =>
    p.getByText(name, { exact: true }).filter({ visible: true }).first().click()
  const snap = async (name) => {
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({
      path: join(dir, name + '.png'),
      animations: 'disabled',
      style: '#demo-caption{display:none!important}',
    })
  }
  // The pauses below provide reading time for captions. All results depend on observed UI state.
  const pause = async (ms) => new Promise((r) => setTimeout(r, ms))
  const caption = async (text) => {
    console.log(Math.round((Date.now() - zero) / 1000), text)
    await p.evaluate((t) => {
      const el = document.getElementById('demo-caption') ?? document.createElement('div')
      el.id = 'demo-caption'
      el.textContent = t
      el.style.cssText =
        'position:fixed;z-index:9999;left:50%;transform:translateX(-50%);bottom:28px;padding:13px 24px;border-radius:10px;color:white;background:#171329f7;font:540 20px/1.4 Inter,system-ui;white-space:nowrap;box-shadow:0 4px 30px #10082638;border:1px solid #9781e5;pointer-events:none'
      document.body.appendChild(el)
    }, text)
  }
  const center = async (selector) =>
    p
      .locator(selector)
      .first()
      .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const zero = Date.now()
  await p.goto(server.url)
  await p.locator('.welcome-options').waitFor()
  // Apply before navigation to any screen that renders machine-local paths.
  await p.addStyleTag({
    content:
      'input[name=directory], .review dd, .prefs > code { transition:none!important } input[name=directory], .review dl > div:nth-child(2) dd, .prefs > code { opacity:0!important }',
  })
  const assertMasked = async (locator) => {
    assert.equal(
      await locator.evaluate((el) => getComputedStyle(el).opacity),
      '0',
      'Local path visible in demo',
    )
  }
  await caption('Chaos Lens   /   Can a field note survive a lost connection?')
  await snap('welcome')
  await pause(3500)
  await click('Skip setup')
  await p.getByRole('heading', { name: 'Overview' }).waitFor()
  await caption('Start with real observations from the local playground.')
  await snap('overview')
  await pause(3500)
  await click('Settings')
  await assertMasked(p.getByText(scratch, { exact: false }))
  await p.getByLabel('Appearance').selectOption('light')
  await click('Save settings')
  await p.locator('html[data-theme=light]').waitFor()
  await caption('Switch to the light theme. Settings stay in this workspace.')
  await pause(2500)
  await p.getByRole('link', { name: 'Get started', exact: true }).click()
  await click('Try Independent Sample')
  await p.locator('[name=directory]').waitFor()
  await assertMasked(p.locator('input[name=directory]'))
  await click('Inspect project')
  await p.locator('.detected').waitFor()
  await caption('Inspect Field Notes and find its Playwright configuration and tests.')
  await snap('onboarding')
  await pause(3800)
  await center('.trust-box')
  await p.locator('[name=trusted]').check()
  await click('Check readiness')
  await p.locator('.checks').waitFor()
  assert.equal(await p.locator('.checks .FAIL').count(), 0)
  await center('.checks')
  await caption('Check the approved origin, test files, browser and storage.')
  await snap('readiness')
  await pause(3700)
  await click('Register project')
  await p.getByText('Run experiment', { exact: true }).first().waitFor()
  await caption('Keep the application and its tests in their own project.')
  await snap('project')
  await pause(2700)
  await click('Profiles')
  await click('New profile')
  await p.getByLabel('Profile name').fill('Field outage')
  await p.getByLabel('Profile ID').fill('field-outage')
  await p.locator('form').getByRole('combobox').first().selectOption('offline')
  await p.getByRole('spinbutton').fill('1800')
  await caption('Define a temporary 1.8 second outage for the test browser.')
  await snap('profiles')
  await pause(3400)
  await click('Save profile')
  await p.locator('.profile-row').filter({ hasText: 'Field outage' }).waitFor()
  await click('Projects')
  await click('Run experiment')
  await p.getByLabel('Custom profile').selectOption('field-outage')
  await caption('Use the existing save test for both runs.')
  await snap('experiment')
  await pause(3400)
  await click('Review experiment')
  await p.locator('.review').waitFor()
  await assertMasked(p.locator('.review dd').filter({ hasText: process.cwd() }))
  await caption('Review the test, browser and condition before execution.')
  await pause(3200)
  await click('Run comparison')
  await p.getByRole('timer').waitFor()
  await caption('Run the baseline first. Repeat with the browser offline after load.')
  await snap('live')
  await p.locator('.lanes').nth(1).waitFor({ timeout: 90000 })
  const pair = p.url()
  assert.deepEqual(await p.locator('.evidence-run .badge').allTextContents(), ['Passed', 'Passed'])
  await caption('Both runs passed. The offline branch exercised extra checks.')
  await snap('comparison')
  await pause(3800)
  await center('.timeline')
  await caption('Align the timelines to see when the connection returned.')
  await snap('timeline-light')
  await pause(3300)
  await p.getByTitle('Zoom in').click()
  await p.locator('.timeline').press('ArrowRight')
  await caption('Zoom in and step through the observed events with the arrow keys.')
  await pause(3000)
  await p.getByTitle('Fit full trace').click()
  await center('.project-checks')
  await caption('Compare individual assertions, including checks unique to one run.')
  await snap('assertions')
  await pause(3200)
  await click('Settings')
  await p.getByLabel('Appearance').selectOption('graphite')
  await click('Save settings')
  await p.locator('html[data-theme=graphite]').waitFor()
  await click('Trends')
  await p.locator('.daily-row').waitFor()
  await caption('Filter recorded history by project, suite, browser or profile.')
  await snap('trends')
  await pause(3800)
  await p.goto(pair)
  await p.locator('.lanes').nth(1).waitFor()
  await center('.timeline')
  await caption('The comparison keeps both timelines and the recorded profile.')
  await snap('timeline')
  await pause(3200)
  const dl = p.waitForEvent('download')
  await click('HTML')
  const file = join(dir, 'field-notes.html')
  await (await dl).saveAs(file)
  const source = readFileSync(file, 'utf8')
  assert.ok(!source.includes(process.cwd()))
  await ctx.setOffline(true)
  await p.goto(pathToFileURL(file).href)
  await p.getByRole('heading').first().waitFor()
  await caption('Reopen the exported HTML offline. No dashboard connection needed.')
  await snap('report')
  await p.emulateMedia({ media: 'print' })
  await p.pdf({ path: join(dir, 'report-print.pdf'), format: 'A4' })
  await p.emulateMedia({ media: 'screen' })
  assert.deepEqual(errors, [])
  await pause(Math.max(4500, 64500 - (Date.now() - zero)))
  await ctx.close()
  await video.saveAs(join(dir, 'chaos-lens-03.webm'))
  console.log('Recorded', dir, (Date.now() - zero) / 1000)
} finally {
  await browser.close()
  await server.close()
  db.close()
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5 })
}
