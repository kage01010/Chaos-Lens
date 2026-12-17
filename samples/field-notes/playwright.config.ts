import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  timeout: 20000,
  expect: { timeout: 8000 },
  use: { baseURL: process.env.NOTES_ORIGIN ?? 'http://127.0.0.1:4399' },
})
