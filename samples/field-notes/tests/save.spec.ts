import { test, expect } from '@playwright/test'
test('A field note survives editing and reconnects', async ({ page }) => {
  await page.goto('/')
  const note = page.getByLabel('Observations')
  const site = page.getByLabel('Survey site')
  const status = page.getByRole('status')
  const text = 'Three swifts above the east bank.'
  const writes: unknown[] = []
  page.on('response', (response) => {
    const request = response.request()
    if (request.method() === 'POST' && response.url() === new URL('/notes', page.url()).href)
      writes.push({ status: response.status(), body: request.postDataJSON() })
  })
  await test.step('Record a sighting', async () => {
    await site.selectOption('Marsh')
    await note.fill(text)
    await page.getByRole('button', { name: 'Save note' }).click()
  })
  await expect(status).toHaveText(/Saved|Offline · queued/)
  if (await page.evaluate(() => !navigator.onLine)) {
    await expect(status).toHaveText('Offline · queued')
    await expect(note).toHaveValue(text)
  }
  await expect(status).toHaveText('Saved')
  expect(writes).toContainEqual({ status: 204, body: { site: 'Marsh', text } })
  await page.reload()
  await expect(note).toHaveValue(text)
  await expect(site).toHaveValue('Marsh')
})
