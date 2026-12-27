import { local } from './acceso-local.js'
import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { conectar } from './sqlite.js'
import './build.js'
const { default: app } = await import('../dist/server/index.js')
const pos = process.argv.indexOf('--port')
const port = Number(process.env.PORT || (pos > 0 ? process.argv[pos + 1] : 3000))
mkdirSync('datos', { recursive: true })
const DB = conectar('datos/inventario.sqlite')
const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host
    if (!['localhost:' + port, '127.0.0.1:' + port].includes(host)) {
      res.writeHead(403).end()
      return
    }
    const headers = new Headers()

    for (const h of ['content-type', 'content-length', 'origin', 'cookie'])
      if (req.headers[h]) headers.set(h, req.headers[h])
    const base = 'http://' + host
    const request = new Request(new URL(req.url, base), {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
      duplex: 'half',
    })
    const response = await app.fetch(request, { DB, local })
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (e) {
    console.error(e)
    res.writeHead(500).end('Error interno')
  }
})
server.listen(port, '127.0.0.1', () =>
  console.log('Inventario disponible en http://127.0.0.1:' + port),
)
