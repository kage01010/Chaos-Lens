import { expect, test } from 'vitest'
import { pack, viewportLeft } from '../apps/dashboard/src/traceLayout.ts'
import type { TraceEvent } from '../packages/shared/model.ts'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium, type Browser } from 'playwright'
import { experiment } from '../packages/engine/index.ts'
import { settings } from '../packages/engine/settings.ts'
import { preset } from '../packages/scenarios/index.ts'
import { dashboard } from '../apps/server/index.ts'
import { store } from '../packages/storage/index.ts'

test('the layout keeps coincident points accessible and separates overlapping timed spans', () => {
  const mark = (seq: number, ms: number, duration?: number): TraceEvent => ({
    track: 'Network',
    label: 'offline',
    seq,
    ms,
    duration,
  })
  const points = [mark(0, 0), mark(1, 0), mark(2, 8), mark(3, 50, 100), mark(4, 70, 60)]
  const rows = pack(points, 1)
  expect(rows).toHaveLength(2)
  expect(rows[0][0].events).toEqual(points.slice(0, 3))
  expect(rows[1][0]).toEqual({ start: 70, end: 130, events: [points[4]] })
  expect(pack(points, 4)[0][0].events).toEqual(points.slice(0, 2))
  expect(viewportLeft(0, 100, 2, 400)).toBe(0)
  expect(viewportLeft(50, 100, 2, 400)).toBe(200)
  expect(viewportLeft(100, 100, 2, 400)).toBe(400)
})

test('navigate and inspect a real trace with the keyboard, pointer, filters, paired view and mobile menu', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lens-timeline-'))
  const db = store(dir)
  let server: Awaited<ReturnType<typeof dashboard>> | undefined
  let browser: Browser | undefined
  try {
    server = await dashboard(db, 0, settings.parse({}))
    browser = await chromium.launch()
    const page = await browser.newPage({ viewport: { width: 1450, height: 980 } })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6000)
    await page.route('**/api/info', (r) => r.abort())
    await page.goto(server.url)
    await page.getByText('Workspace unavailable', { exact: true }).waitFor()
    await page.unroute('**/api/info')
    await page.getByRole('button', { name: 'Try again' }).click()
    // First launch now has an explicit path to the empty overview.
    await page.getByRole('button', { name: 'Skip setup' }).click()
    await page.getByText('Ready for your first experiment').waitFor()
    const s = preset('interrupted-save')
    const run = await experiment(s, 'buggy', { store: db })
    await experiment(s, 'corrected', { store: db })
    const failed = run.events.find((e) => e.track === 'Failure')!
    expect(failed).toBeDefined()
    await page.goto(server.url + '/#run/' + run.id)
    await page.reload()
    const panel = page.getByRole('region', { name: 'Chaos timeline' })
    const position = page.getByLabel('Playback position')
    const eventName = page.locator('.inspect h3')
    await panel.waitFor()
    expect(await eventName.innerText()).toBe(failed.label)
    expect(await position.inputValue()).toBe(String(failed.ms))
    await panel.press('ArrowLeft')
    expect(await eventName.innerText()).toBe(run.events[failed.seq - 1].label)
    await panel.press('ArrowRight')
    expect(await eventName.innerText()).toBe(failed.label)
    await panel.press('=')
    await expect
      .poll(() => page.locator('.trace-window').evaluate((el) => el.scrollLeft))
      .toBeGreaterThan(0)
    await page.getByTitle('Fit full trace').click()
    const axis = await page.locator('.axis').boundingBox()
    if (!axis) throw Error('Missing ruler')
    await page.mouse.move(axis.x + axis.width * 0.2, axis.y + 12)
    await page.mouse.down()
    await page.mouse.move(axis.x + axis.width * 0.5, axis.y + 12)
    await page.mouse.up()
    expect(Math.abs(Number(await position.inputValue()) - run.duration / 2)).toBeLessThan(4)
    await page.getByTitle('Jump to next failure').click()
    expect(await position.inputValue()).toBe(String(failed.ms))
    await position.press('Home')
    await panel.press('Space')
    await expect.poll(async () => Number(await position.inputValue())).toBeGreaterThan(0)
    await panel.press('Space')
    await page.getByTitle('Play', { exact: true }).waitFor()
    await page.getByLabel('Filter tracks').selectOption('CPU')
    await page.getByText('No events on this track').waitFor()
    await page.getByText('Show active tracks').click()
    const group = page.locator('[data-track="State"] .cluster').first()
    await group.click()
    expect(await eventName.innerText()).toBe('CREATED')
    await group.click()
    expect(await eventName.innerText()).toBe('PREPARING')
    await page.locator('.event-log summary').click()
    await page.getByLabel('Search events').fill('disconnected')
    await page.locator('.logs button').first().click()
    expect(await eventName.innerText()).toBe('POST /api/save')
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.locator('.lanes').nth(1).waitFor()
    await page.getByTitle('Zoom in').click()
    const panes = page.locator('.trace-window')
    await panes.first().evaluate((el) => {
      el.scrollLeft = 140
    })
    await expect.poll(() => panes.nth(1).evaluate((el) => el.scrollLeft)).toBe(140)
    for (const width of [768, 390, 320]) {
      await page.setViewportSize({ width, height: 840 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    const menu = page.getByRole('button', { name: 'Open navigation' })
    await menu.press('Enter')
    await page.keyboard.press('Escape')
    expect(await menu.getAttribute('aria-expanded')).toBe('false')
    await menu.press('Enter')
    await page.getByRole('link', { name: 'Experiments' }).click()
    const query = page.getByLabel('Search experiments')
    await query.fill('no such experiment')
    await page.getByText('Clear filters').click()
    expect(await page.locator('tbody tr').count()).toBe(2)
    await page.goto(server.url + '/#run/' + crypto.randomUUID())
    await page.getByText('Could not load this run').waitFor()
    expect(errors).toEqual([])
  } finally {
    await browser?.close()
    await server?.close()
    db.close()
    rmSync(dir, { recursive: true })
  }
}, 45000)
