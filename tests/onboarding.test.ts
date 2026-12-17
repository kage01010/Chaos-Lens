import { test, expect, vi } from 'vitest'
import { chromium } from 'playwright'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { store } from '../packages/storage/index.ts'
import { settings, config } from '../packages/engine/settings.ts'
import { dashboard } from '../apps/server/index.ts'

test('first launch, keyboard navigation, preferences, review, profiles and history', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens onboarding '))
  const preferences = join(dir, 'settings.json')
  const db = store(dir)
  const initial = settings.parse({ directory: dir })
  const server = await dashboard(db, 0, initial, { preferences, samplePort: 0 })
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage({ colorScheme: 'light', reducedMotion: 'reduce' })
    p.setDefaultTimeout(8000)
    const errors: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    const click = (name: string) => p.getByText(name, { exact: true }).first().click()
    await p.goto(server.url)
    await p.locator('.welcome-options').waitFor()
    await p.keyboard.press('Tab')
    expect(await p.evaluate(() => document.activeElement?.className)).toBe('skip-link')
    await click('Skip setup')
    await click('Settings')
    for (const appearance of ['light', 'graphite', 'system']) {
      await p.getByLabel('Appearance').selectOption(appearance)
      await click('Save settings')
      await p.locator('html[data-theme=' + appearance + ']').waitFor()
      expect(config(preferences).appearance).toBe(appearance)
    }
    await p.reload()
    await p.locator('.prefs').waitFor()
    expect(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      'light',
    )
    await p.emulateMedia({ colorScheme: 'dark' })
    await p.waitForFunction(() => getComputedStyle(document.documentElement).colorScheme === 'dark')
    const conflict = await p.request.post(server.url + '/api/settings', {
      headers: { 'x-chaos-lens': 'local' },
      data: { previous: initial, value: initial },
    })
    expect(conflict.status()).toBe(409)
    await p.getByRole('link', { name: 'Get started', exact: true }).click()
    await click('Try Independent Sample')
    await p.locator('[name=trusted]').check()
    await click('Inspect project')
    await p.locator('.detected').waitFor()
    const origin = p.locator('[name=origin]')
    const original = await origin.inputValue()
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    const sent = p.waitForRequest('**/api/readiness')
    await p.route(
      '**/api/readiness',
      async (route) => {
        await held
        await route.continue()
      },
      { times: 1 },
    )
    await click('Check readiness')
    await sent
    await origin.fill('http://127.0.0.1:1')
    expect(await p.locator('[name=trusted]').isChecked()).toBe(false)
    release()
    await p.locator('#readiness:enabled').waitFor()
    expect(await p.locator('.checks').count()).toBe(0)
    await origin.fill(original)
    await p.locator('[name=trusted]').check()
    await click('Check readiness')
    await p.locator('.checks').waitFor()
    expect(await p.locator('.checks .FAIL').count()).toBe(0)
    expect(await p.locator('.checks').innerText()).toContain('Local storage writable')
    await click('Register project')
    await p.getByText('Run experiment', { exact: true }).first().waitFor()
    await p.getByRole('link', { name: 'Get started', exact: true }).click()
    await click('Try Independent Sample')
    await p.getByText('Run experiment', { exact: true }).first().waitFor()
    expect(db.projects.list()).toHaveLength(1)
    await click('Profiles')
    await click('New profile')
    await p.getByLabel('Profile name').fill('Marsh latency')
    await p.getByLabel('Profile ID').fill('marsh-latency')
    await click('Save profile')
    const profile = p.locator('.profile-row').filter({ hasText: 'Marsh latency' })
    await profile.getByRole('button', { name: 'Edit' }).click()
    await p.getByLabel('Profile name').fill('Marsh latency revised')
    await click('Save profile')
    await p.locator('.profile-row').filter({ hasText: 'Marsh latency revised' }).waitFor()
    expect(db.profiles.get('marsh-latency').definition.name).toBe('Marsh latency revised')
    await click('Projects')
    await click('Run experiment')
    await p.getByLabel('Custom profile').selectOption('marsh-latency')
    await click('Review experiment')
    await click('Run comparison')
    await p.locator('.lanes').nth(1).waitFor({ timeout: 55000 })
    expect(await p.locator('.evidence-run .badge').allTextContents()).toEqual(['Passed', 'Passed'])
    await click('Trends')
    await p
      .locator('.filters3')
      .getByRole('combobox', { name: /^profile$/i })
      .selectOption('marsh-latency')
    await p.waitForFunction(() => document.querySelectorAll('.project-row').length === 1)
    expect(await p.locator('.project-row').innerText()).toContain('marsh-latency')
    const history = db.projects.history()
    vi.spyOn(db.projects, 'history').mockReturnValue({ ...history, unreadable: ['damaged'] })
    // A corrupt entry must not silently disappear from the all-project history.
    await p.goto(server.url + '/#records')
    await p.getByRole('alert').filter({ hasText: 'unreadable records excluded' }).waitFor()
    expect(errors).toEqual([])
  } finally {
    await browser.close()
    await server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
}, 90000)
