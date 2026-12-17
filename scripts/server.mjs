// Minimal static server for the built app. Used by the smoke harness and `npm run serve`.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

export function serve(root, port = 0) {
  const base = resolve(root)
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      let rel = decodeURIComponent(url.pathname)
      if (rel.endsWith('/')) rel += 'index.html'
      const file = join(base, normalize(rel).replace(/^(\.\.[/\\])+/, ''))
      if (!file.startsWith(base)) { res.writeHead(403).end('forbidden'); return }
      const s = await stat(file).catch(() => null)
      const target = s && s.isFile() ? file : join(base, 'index.html')
      const body = await readFile(target)
      res.writeHead(200, {
        'content-type': TYPES[extname(target)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
        'service-worker-allowed': '/',
      })
      res.end(body)
    } catch (err) {
      res.writeHead(500).end(String(err))
    }
  })
  return new Promise((ok) => {
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address()
      ok({ server, port: typeof addr === 'object' && addr ? addr.port : port })
    })
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { port } = await serve(process.argv[2] ?? 'dist', Number(process.argv[3] ?? 5190))
  console.log(`BOTVOX served at http://127.0.0.1:${port}/`)
}
