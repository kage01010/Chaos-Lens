import { test, expect } from 'vitest'
import { chromium, type Page } from 'playwright'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { store, type Store } from '../packages/storage/index.ts'
import { settings, config } from '../packages/engine/settings.ts'
import { projectManager } from '../packages/engine/projects.ts'
import { notes } from './project-helper.ts'
import { dashboard } from '../apps/server/index.ts'

async function visit(check: (page: Page, url: string, db: Store, prefs: string) => Promise<void>) {
  const dir = mkdtempSync(join(tmpdir(), 'lens-ui-')),
    db = store(dir),
    prefs = join(dir, 'settings.json')
  const server = await dashboard(db, 0, settings.parse({ directory: dir }), {
    preferences: prefs,
    samplePort: 0,
  })
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await check(page, server.url, db, prefs)
    expect(errors).toEqual([])
  } finally {
    await browser.close()
    await server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
}
test('first load honors CSP without an eval probe', () =>
  visit(async (p, url) => {
    const errors: string[] = []
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const res = await p.goto(url)
    const policy = res?.headers()['content-security-policy']
    expect(policy).toContain("default-src 'self'")
    expect(policy).not.toContain('unsafe-eval')
    await p.locator('.welcome-options').waitFor()
    expect(errors).toEqual([])
  }))
test('blocked browser storage still allows onboarding and the sample', () =>
  visit(async (p, url) => {
    await p.addInitScript(() => {
      for (const key of ['localStorage', 'sessionStorage'])
        Object.defineProperty(window, key, {
          get() {
            throw new DOMException('blocked', 'SecurityError')
          },
        })
    })
    await p.goto(url)
    await p.getByText('Try Independent Sample').click()
    await p.locator('[name=trusted]').waitFor()
    expect(await p.locator('[name=origin]').inputValue()).toMatch(/^http:\/\/127\.0\.0\.1:/)
    await p.goto(url + '/#')
    await p.getByRole('heading', { name: 'Overview', exact: true }).waitFor()
  }))
test('a rejected scenario displays the server message once and no false success', () =>
  visit(async (p, url, db) => {
    await p.route('**/api/run', (route) =>
      route.fulfill({ status: 400, json: { message: 'Test message' } }),
    )
    await p.goto(url + '/#scenarios')
    await p.getByText('Run scenario', { exact: true }).click()
    const alert = p.getByRole('alert').filter({ hasText: 'Test message' })
    expect(await alert.innerText()).toBe('Test message')
    expect(db.list()).toEqual([])
  }))
test('settings allow empty drafts, enforce server bounds and surface a failed write', () =>
  visit(async (p, url, db, prefs) => {
    await p.goto(url + '/#settings')
    const inputs = p.locator('.prefs input[type=number]')
    const save = p.getByRole('button', { name: 'Save settings' })
    await inputs.first().fill('')
    expect(await inputs.first().inputValue()).toBe('')
    expect(
      await inputs.evaluateAll((els) =>
        els.map((el) => [el.getAttribute('min'), el.getAttribute('max')]),
      ),
    ).toEqual([
      ['0', '3650'],
      ['500', '120000'],
      ['320', '2400'],
      ['320', '1600'],
    ])
    await inputs.first().fill('3651')
    expect(await inputs.first().evaluate((el) => el.matches(':invalid'))).toBe(true)
    await inputs.first().fill('0')
    await p.route(
      '**/api/settings',
      (r) => r.fulfill({ status: 400, json: { message: 'Invalid settings' } }),
      { times: 1 },
    )
    await save.click()
    await p.getByRole('alert').filter({ hasText: 'Invalid settings' }).waitFor()
    expect(config(prefs).retentionDays).toBe(30)
    await save.click()
    await p.getByRole('button', { name: 'Saved', exact: true }).waitFor()
    expect(config(prefs).retentionDays).toBe(0)
    expect(db.list()).toHaveLength(0)
  }))
test.each([30, 0])('project retention from %i requires consent before submitting', (days) =>
  visit(async (p, url, db) => {
    const project = projectManager(db).add({
      ...notes(),
      environment: 'STAGING',
      authorized: true,
      retentionDays: days,
    })
    await p.goto(url + '/#edit/notes')
    const trust = p.locator('[name=trusted]'),
      auth = p.locator('[name=authorized]')
    await trust.check()
    await auth.check()
    await p.locator('[name=retentionDays]').fill('1')
    expect(await trust.isChecked()).toBe(false)
    expect(await auth.isChecked()).toBe(false)
    await trust.check()
    await auth.check()
    const messages: string[] = []
    let writes = 0
    p.on('request', (req) => {
      if (req.method() === 'PUT') writes++
    })
    p.on('dialog', async (d) => {
      messages.push(d.message())
      if (messages.length === 1) await d.dismiss()
      else await d.accept()
    })
    const save = p.getByRole('button', { name: 'Save changes' })
    await save.click()
    expect(await save.isEnabled()).toBe(true)
    expect(messages[0]).toMatch(/Delete runs older than 1 day/)
    expect(writes).toBe(0)
    expect(db.projects.get('notes').revision).toBe(project.revision)
    await save.click()
    await p.waitForURL('**/#project/notes')
    expect(db.projects.get('notes').retentionDays).toBe(1)
    expect(writes).toBe(1)
  }),
)
test.each([
  ['chromium', 'Network latency'],
  ['webkit', 'Narrow viewport'],
])('default for %s survives environment selection', (engine, label) =>
  visit(async (p, url, db) => {
    projectManager(db).add({ ...notes(), browser: { name: engine, width: 1280, height: 800 } })
    await p.goto(url + '/#new/notes')
    const selected = p.getByRole('button', { name: new RegExp(label) })
    expect(await selected.getAttribute('aria-pressed')).toBe('true')
    await p.getByRole('button', { name: /Local development/ }).click()
    expect(await selected.getAttribute('aria-pressed')).toBe('true')
  }),
)

test('inspection autofill revokes both consents before submission', () =>
  visit(async (p, url) => {
    await p.goto(url + '/#register//STAGING')
    await p.locator('[name=directory]').fill('samples/field-notes')
    const trust = p.locator('[name=trusted]'),
      auth = p.locator('[name=authorized]')
    await trust.check()
    await auth.check()
    await p.getByText('Inspect project', { exact: true }).click()
    await p.locator('.detected').waitFor()
    expect(await p.locator('[name=id]').inputValue()).toBe('field-notes')
    expect(await trust.isChecked()).toBe(false)
    expect(await auth.isChecked()).toBe(false)
  }))
test('wizard timeout can be rewritten from an empty draft', () =>
  visit(async (p, url, db) => {
    projectManager(db).add(notes())
    await p.goto(url + '/#new/notes')
    const timeout = p.getByLabel('Timeout per run')
    await timeout.fill('')
    expect(await timeout.inputValue()).toBe('')
    expect(await timeout.evaluate((e) => e.matches(':invalid'))).toBe(true)
    await timeout.fill('3000')
    await p.getByRole('button', { name: 'Review experiment' }).click()
    await p.getByText(/3 s per run/).waitFor()
  }))
test('a damaged sample cache does not prevent manual registration', () =>
  visit(async (p, url) => {
    await p.addInitScript(() => sessionStorage.setItem('lens-sample', '{'))
    await p.goto(url + '/#register//sample')
    await p.locator('.project-form').waitFor()
    expect(await p.locator('[name=directory]').inputValue()).toBe('')
    expect(await p.locator('[name=trusted]').isChecked()).toBe(false)
  }))

test('playground preview switches between fixed local fixture URLs', () =>
  visit(async (p, url) => {
    await p.goto(url)
    await p.getByText('Explore Playground').click()
    const frame = p.locator('iframe[title="Local fixture preview"]')
    await frame.waitFor()
    const original = await frame.getAttribute('src')
    expect(original).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[a-z-]+\?mode=buggy$/)
    await p.getByLabel('Implementation').selectOption('corrected')
    await p.locator('iframe[src$="?mode=corrected"]').waitFor()
    expect(await frame.getAttribute('src')).toBe(original?.replace('buggy', 'corrected'))
  }))
