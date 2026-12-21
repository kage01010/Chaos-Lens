import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { once } from 'node:events'

// The bundled fixture is immutable for the lifetime of the dashboard.
const html = readFileSync(new URL('index.html', import.meta.url))

export async function start(port = 4399) {
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'GET' && req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(html)
      return
    }
    if (req.method === 'POST' && req.url === '/notes') {
      req.resume()
      req.on('end', () => {
        res.writeHead(204)
        res.end()
      })
      return
    }
    res.writeHead(404)
    res.end()
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  return {
    origin,
    close: async () => {
      server.close()
      server.closeAllConnections()
      await once(server, 'close')
    },
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = await start(Number(process.env.PORT ?? 4399))
  console.log('Field Notes  ' + app.origin)
  process.once('SIGINT', () => void app.close())
  process.once('SIGTERM', () => void app.close())
}
