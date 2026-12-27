import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import api, { manejarError } from './app.js'
import recursos from 'recursos:locales'
const app = new Hono()
app.use(
  '*',
  secureHeaders({
    xFrameOptions: false,
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'self'"],
    },
  }),
)
app.route('/api', api)
app.onError(manejarError)
app.get('*', (c) => {
  const archivo = recursos[c.req.path]
  if (!archivo || !Object.hasOwn(recursos, c.req.path)) return c.text('Página no encontrada', 404)
  const [mime, contenido] = archivo
  return c.body(
    mime === 'font/woff2' ? Uint8Array.from(atob(contenido), (ch) => ch.charCodeAt(0)) : contenido,
    200,
    {
      'Content-Type': mime,
      'Cache-Control': mime === 'font/woff2' ? 'public, max-age=604800' : 'no-cache',
    },
  )
})
export default app
