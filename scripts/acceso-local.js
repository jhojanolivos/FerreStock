import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { exigir, cadena } from '../api/validacion.js'

const derivar = promisify(scrypt)
const segundos = 8 * 3600
const sesiones = new Map(),
  intentos = new Map()
const token = (c) => getCookie(c, 'fs_sid')
const crearSal = () => randomBytes(16).toString('hex')
async function cifrar(clave) {
  exigir(
    typeof clave === 'string' && clave.trim().length >= 10 && clave.length <= 128,
    'Usa de 10 a 128 caracteres para la contraseña.',
  )
  const sal = crearSal()
  return sal + ':' + (await derivar(clave, sal, 64)).toString('hex')
}
async function coincide(clave, credencial) {
  const [sal, hash] = credencial?.split(':') ?? [crearSal(), '00'.repeat(64)]
  const calculado = await derivar(clave, sal, 64)
  return timingSafeEqual(calculado, Buffer.from(hash, 'hex')) && !!credencial
}
function revocar(id) {
  for (const [key, s] of sesiones) if (s.id === id) sesiones.delete(key)
}
export const local = {
  cifrar,
  revocar,
  actual(c) {
    const s = sesiones.get(token(c))
    if (s && s.hasta > Date.now()) return s.id
    sesiones.delete(token(c))
  },
  async entrar(c) {
    const d = c.get('datos'),
      correo = cadena(d.correo, 'Correo', 160).toLowerCase()
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo), 'Correo inválido.')
    exigir(typeof d.clave === 'string' && d.clave.length <= 128, 'Contraseña inválida.')
    const db = c.env.DB
    const intento = intentos.get(correo)
    if (intento?.hasta > Date.now()) exigir(intento.n < 7, 'Demasiados intentos. Espera 5 minutos.', 429)
    else intentos.set(correo, { n: 0, hasta: Date.now() + 300000 })
    intentos.get(correo).n++
    if (d.nombre !== undefined) {
      const nombre = cadena(d.nombre, 'Nombre', 70)
      const fila = await db
        .prepare(
          "INSERT INTO usuarios(nombre,correo,rol,credencial) SELECT ?,?,'admin',? WHERE NOT EXISTS(SELECT 1 FROM usuarios) RETURNING id",
        )
        .bind(nombre, correo, await cifrar(d.clave))
        .first()
      exigir(fila, 'Ya hay un administrador. Inicia sesión.', 409)
    }
    const u = await db.prepare('SELECT * FROM usuarios WHERE correo=?').bind(correo).first()
    exigir(
      (await coincide(d.clave, u?.credencial)) && u.activo,
      'Correo o contraseña incorrectos, o cuenta desactivada.',
      401,
    )
    intentos.delete(correo)
    for (const [k, s] of sesiones) if (s.hasta <= Date.now()) sesiones.delete(k)
    sesiones.delete(token(c))
    const key = randomBytes(32).toString('hex')
    sesiones.set(key, { id: u.id, hasta: Date.now() + segundos * 1000 })
    setCookie(c, 'fs_sid', key, { maxAge: segundos, httpOnly: true, sameSite: 'Strict', path: '/' })
    return c.json({ ok: true })
  },
  salir(c) {
    sesiones.delete(token(c))
    deleteCookie(c, 'fs_sid', { path: '/' })
    return c.json({ ok: true })
  },
  async cambiar(c) {
    const { actual, clave } = c.get('datos'),
      id = c.get('usuario').id
    const db = c.env.DB
    const u = await db.prepare('SELECT credencial FROM usuarios WHERE id=?').bind(id).first()
    exigir(
      typeof actual === 'string' && actual.length <= 128 && (await coincide(actual, u.credencial)),
      'La contraseña actual es incorrecta.',
    )
    await db
      .prepare('UPDATE usuarios SET credencial=? WHERE id=? RETURNING id')
      .bind(await cifrar(clave), id)
      .first()
    revocar(id)
    return this.salir(c)
  },
}
