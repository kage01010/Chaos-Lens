import { test, expect } from 'vitest'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { start } from '../samples/field-notes/server.mjs'
import { dashboard } from '../apps/server/index.ts'
import { settings } from '../packages/engine/settings.ts'
import { store } from '../packages/storage/index.ts'

test('register, compare, inspect, export, cancel and archive a developer-owned suite', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-ui-'))
  const db = store(dir)
  const app = await start(0)
  const server = await dashboard(db, 0, settings.parse({}))
  const browser = await chromium.launch()
  try {
    const ctx = await browser.newContext()
    const page = await ctx.newPage()
    page.setDefaultTimeout(12000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const click = (name: string) => page.getByText(name, { exact: true }).first().click()
    const fill = (name: string, v: string) => page.locator('[name=' + name + ']').fill(v)
    await page.goto(server.url)
    await click('Projects')
    await click('Add project')
    await fill('name', 'Field Notes')
    await fill('id', 'notes')
    await fill('directory', 'samples/field-notes')
    await fill('origin', app.origin)
    await page.getByLabel('Suite ID').fill('first')
    await click('Add suite')
    await page.getByLabel('Suite ID').nth(1).fill('save')
    await page.getByLabel('Spec file').nth(1).fill('tests/save.spec.ts')
    await click('Add suite')
    await page.getByLabel('Suite ID').nth(2).fill('third')
    await page.getByLabel('Default suite').selectOption({ label: 'save' })
    await button('Remove suite 1').click()
    expect(await page.locator('[name=defaultSuite] option:checked').innerText()).toBe('save')
    await button('Remove suite 2').click()
    await page.locator('[name=trusted]').check()
    await click('Register project')
    await click('Check')
    await page.getByText('The local origin responded.').waitFor()
    expect(db.projects.get('notes').selected).toBe('save')
    await click('Configure')
    await fill('version', '1.0.0')
    await page.locator('[name=trusted]').check()
    await click('Save changes')
    await click('Run experiment')
    await click('Check')
    await page.getByText('The local origin responded.').waitFor()
    await click('Temporary outage')
    await click('Review experiment')
    await click('Run comparison')
    await page.getByRole('timer').waitFor()
    await page.locator('.lanes').nth(1).waitFor({ timeout: 50000 })
    expect(await page.locator('.evidence-run .badge').allTextContents()).toEqual([
      'Passed',
      'Passed',
    ])
    expect(await page.getByText('Online observed').isVisible()).toBe(true)
    await page.getByTitle('Zoom in').click()
    await page.getByLabel('Filter tracks').selectOption('Network')
    await page.getByLabel('Filter tracks').selectOption('')
    for (const width of [390, 320, 1440]) {
      await page.setViewportSize({ width, height: 920 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([])
    for (const f of ['HTML', 'MD', 'JSON']) {
      const dl = page.waitForEvent('download')
      await click(f)
      const target = join(dir, 'report.' + f.toLowerCase())
      await (await dl).saveAs(target)
      const body = readFileSync(target, 'utf8')
      expect(body).not.toContain(app.origin)
      expect(body).not.toContain('Three swifts')
      if (f === 'JSON') expect(JSON.parse(body).comparison.outcome).toBe('PASSED')
      else expect(body).toContain('Baseline')
      if (f === 'HTML') {
        const offline = await browser.newContext({ offline: true })
        const tab = await offline.newPage()
        await tab.goto(pathToFileURL(target).href)
        await tab.getByText('disrupted timeline', { exact: true }).waitFor()
        await offline.close()
      }
    }
    await page.getByLabel('Compare with').selectOption('')
    await page.locator('.lanes').waitFor()
    await click('Project history')
    await click('Run experiment')
    await click('Baseline only')
    await click('Review experiment')
    await click('Start experiment')
    await button('Cancel').click()
    await page.locator('.detail-heading .badge.CANCELLED').waitFor()
    page.on('dialog', (d) => void d.accept())
    await page.getByTitle('Delete project run').click()
    await click('Archive')
    await click('Restore')
    await click('Archive')
    await click('Remove')
    await page.getByText('Connect your first application').waitFor()
    expect(db.projects.list()).toEqual([])
    expect(errors).toEqual([])
  } finally {
    await browser.close()
    await server.close()
    await app.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
}, 100000)

test('wizard scopes projects, preserves choices and requires fresh staging confirmation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-review-'))
  const db = store(dir)
  const app = await start(0)
  const service = await dashboard(db, 0, settings.parse({}))
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(10000)
    const click = (name: string) => page.getByText(name, { exact: true }).first().click()
    await page.goto(service.url + '/#new')
    await page.getByRole('button', { name: /Playground/ }).press('Enter')
    await click('Choose a scenario')
    await page.waitForURL('**/#scenarios')
    await page.locator('nav a[href="#new"]').click()
    await click('Authorized staging')
    await click('Add project')
    await page.getByRole('combobox', { name: 'Environment', exact: true }).waitFor()
    expect(
      await page.getByRole('combobox', { name: 'Environment', exact: true }).inputValue(),
    ).toBe('STAGING')
    for (const [name, value] of Object.entries({
      name: 'Notes QA',
      id: 'stage',
      directory: 'samples/field-notes',
      origin: app.origin,
    }))
      await page.locator('[name=' + name + ']').fill(value)
    await page.getByLabel('Suite ID').fill('save')
    await page.getByLabel('Spec file').fill('tests/save.spec.ts')
    await page.locator('[name=trusted]').check()
    await page.locator('[name=authorized]').check()
    await click('Register project')
    await click('Run experiment')
    await click('Local development')
    await page.getByText('No active local projects').waitFor()
    await click('Authorized staging')
    await click('Check')
    await page.getByText(/Staging is contacted only/).waitFor()
    await click('Disrupted only')
    for (const name of [
      'Network latency',
      'Temporary outage',
      'Slow upload',
      'CPU slowdown',
      'Narrow viewport',
      'Slow download',
    ]) {
      const option = page.getByRole('button', { name: new RegExp(name) })
      await option.click()
      expect(await option.getAttribute('aria-pressed')).toBe('true')
    }
    await page.getByLabel('Timeout per run (ms)').fill('60000')
    await page.getByLabel('Keep sanitized request events').uncheck()
    await click('Review experiment')
    await page.getByText(/Omit request metadata/).waitFor()
    await page.getByText(/60 s per run/).waitFor()
    const launch = page.getByRole('button', { name: 'Start experiment' })
    expect(await launch.isDisabled()).toBe(true)
    const consent = page.getByLabel(/I confirm authorization/)
    await consent.check()
    expect(await launch.isEnabled()).toBe(true)
    await click('Back')
    await click('Review experiment')
    expect(await launch.isDisabled()).toBe(true)
    expect(await consent.isChecked()).toBe(false)
    await consent.check()
    await launch.click()
    await page.locator('.lanes').waitFor({ timeout: 45000 })
    const run = db.projects.history('stage').runs[0]
    expect(run).toMatchObject({
      environment: 'STAGING',
      outcome: 'PASSED',
      mode: 'disrupted',
      profile: 'download',
      details: false,
      timeout: 60000,
    })
    await click('Environment & reproduction')
    await page.getByText(/"fingerprint"/).waitFor()
    await page.locator('nav a[href="#experiments"]').click()
    await page.getByRole('link', { name: /Project history/ }).click()
    await page.getByText('Project experiments').waitFor()
    await page.locator('.project-row').click()
    await page.waitForURL('**/#result/' + run.id)
  } finally {
    await browser.close()
    await service.close()
    await app.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
}, 85000)
