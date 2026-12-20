import { test, expect } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { chromium, type Browser } from 'playwright'
import { preset } from '../packages/scenarios/index.ts'
import { dashboard } from '../apps/server/index.ts'
import { settings } from '../packages/engine/settings.ts'
import { store } from '../packages/storage/index.ts'
test('dashboard drives a real experiment and displays its trace', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-dash-'))
  const db = store(dir)
  let server: Awaited<ReturnType<typeof dashboard>> | undefined
  let browser: Browser | undefined
  try {
    server = await dashboard(db, 0, settings.parse({ timeout: 12500 }))
    browser = await chromium.launch()
    const page = await (await browser.newContext()).newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6500)
    const click = (name: string) => page.getByText(name, { exact: true }).first().click()
    const validated = await fetch(server.url + '/api/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-chaos-lens': 'local' },
      body: JSON.stringify({
        yaml: JSON.stringify({ ...preset('interrupted-save'), timeout: undefined }),
      }),
    })
    expect((await validated.json()).timeout).toBe(12500)
    await page.goto(server.url)
    await click('Scenarios')
    const input = page.getByLabel('Scenario YAML')
    const yaml = await input.inputValue()
    await input.fill('bad: data')
    const invalid = page.locator('.editor .ERROR').filter({ hasText: 'validate' })
    await invalid.waitFor()
    expect(await invalid.innerText()).toMatch(
      /CL-\d{4}.*validate.*name Invalid input.*fixture Invalid option/s,
    )
    expect(await invalid.innerText()).not.toContain('Error:')
    expect(await page.getByText('Run scenario').isDisabled()).toBe(true)
    await input.fill(yaml)
    await click('Run scenario')
    await page.getByRole('timer').filter({ hasText: '12.50s deadline' }).waitFor()
    await page.getByRole('heading', { name: 'editor mismatch', exact: true }).waitFor()
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([])
    await page.getByTitle('Zoom in').click()
    await page.getByLabel('Filter tracks').selectOption('API')
    await page.locator('.rail .mark').first().click()
    await page
      .locator('.inspect')
      .getByText('net::ERR_INTERNET_DISCONNECTED', { exact: true })
      .waitFor()
    const download = page.waitForEvent('download')
    await click('HTML')
    expect((await download).suggestedFilename()).toMatch(/html$/)
    await click('Replay')
    await click('Cancel')
    await page.locator('.badge.CANCELLED').waitFor()
    await click('Comparison')
    await page.getByLabel('Left run').waitFor()
    await page.locator('.lanes').nth(1).waitFor()
    await click('Playground')
    await page.frameLocator('iframe').locator('#editor').fill('Preview')
    await click('Settings')
    await page.getByText('Local storage').waitFor()
    await click('Experiments')
    await page.getByLabel('Status').selectOption('FAIL')
    expect(await page.locator('tbody tr').count()).toBe(1)
    await page.setViewportSize({ width: 390, height: 830 })
    await page.locator('tbody a').first().click()
    await page.locator('.lanes').waitFor()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    expect(errors).toEqual([])
    const bad = await fetch(server.url + '/api/cancel', {
      method: 'POST',
      headers: { origin: 'http://external.invalid' },
    })
    expect(bad.status).toBe(403)
  } finally {
    await browser?.close()
    await server?.close()
    db.close()
    rmSync(dir, { recursive: true })
  }
}, 35000)
