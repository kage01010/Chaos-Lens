// Use the explicitly trusted project's Playwright runtime in a disposable process.
// Never import a developer package into the dashboard or CLI process.
import { createRequire } from 'node:module'
const runtime = createRequire(process.argv[2])('playwright')
let server
let closing = false
async function close() {
  closing = true
  if (server) await server.close()
  if (process.connected) process.disconnect()
}
process.once('disconnect', () => {
  if (!closing) void close()
})
process.once('message', () => void close())
try {
  server = await runtime.chromium.launchServer({
    host: '127.0.0.1',
    headless: true,
    timeout: Number(process.argv[3]),
  })
  if (closing) await close()
  else process.send(server.wsEndpoint())
} catch {
  process.exitCode = 1
  await close()
}
