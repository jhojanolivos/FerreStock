import { exigir, cadena, entero } from './validacion.js'

const publicos = 'id,nombre,correo,rol,activo'
const consulta = (c, sql, ...args) =>
  c.env.DB.prepare(sql)
    .bind(...args)
    .first()
function email(valor) {
  const cuenta = cadena(valor, 'Correo', 160).toLowerCase()
  exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cuenta), 'Escribe un correo válido.')
  return cuenta
}
async function identidadPrivada(c) {
  const uid = c.req.header('oai-authenticated-user-id'),
    correo = c.req.header('oai-authenticated-user-email')
  exigir(uid && correo, 'Ingresa con tu cuenta para abrir FerreStock.', 401)
  const cuenta = email(correo)
  let usuario = await consulta(c, 'SELECT ' + publicos + ' FROM usuarios WHERE identidad=?', uid)
  if (!usuario) {
    // La primera apertura se hace con el sitio privado y exclusivo del propietario.
    await consulta(
      c,
      `INSERT OR IGNORE INTO usuarios(nombre,correo,rol,identidad)
      SELECT ?,?,'admin',? WHERE NOT EXISTS(SELECT 1 FROM usuarios) RETURNING id`,
      cuenta.split('@')[0],
      cuenta,
      uid,
    )
    await consulta(
      c,
      'UPDATE usuarios SET identidad=? WHERE correo=? AND identidad IS NULL AND activo=1 RETURNING id',
      uid,
      cuenta,
    )
    usuario = await consulta(c, 'SELECT ' + publicos + ' FROM usuarios WHERE identidad=?', uid)
  }
  exigir(
    usuario?.activo,
    'Esta cuenta no tiene acceso al inventario. Solicita el alta al administrador.',
    403,
  )
  return usuario
}
export async function acceso(c, next) {
  const ruta = new URL(c.req.url).pathname.replace(/^\/api/, '')
  const local = c.env.local
  let usuario
  if (local) {
    if (ruta === '/sesion' && c.req.method === 'POST') return local.entrar(c)
    if (ruta === '/sesion' && c.req.method === 'DELETE') return local.salir(c)
    const n = local.actual(c)
    if (n)
      usuario = await consulta(c, 'SELECT ' + publicos + ' FROM usuarios WHERE id=? AND activo=1', n)
    if (!usuario && ruta === '/sesion' && c.req.method === 'GET') {
      return c.json({ local: true, inicial: !(await consulta(c, 'SELECT id FROM usuarios LIMIT 1')) })
    }
    exigir(usuario, 'La sesión terminó. Vuelve a ingresar.', 401)
  } else usuario = await identidadPrivada(c)
  c.set('usuario', usuario)
  if (
    ruta.startsWith('/usuarios') ||
    (c.req.method !== 'GET' && ruta !== '/movimientos' && ruta !== '/clave')
  ) {
    exigir(usuario.rol === 'admin', 'Esta acción requiere una cuenta de administrador.', 403)
  }
  return next()
}
export function cuentas(api) {
  api.get('/sesion', (c) => c.json({ usuario: c.get('usuario'), local: !!c.env.local }))
  api.put('/clave', (c) => {
    exigir(c.env.local, 'Gestiona la contraseña en tu cuenta de acceso.', 400)
    return c.env.local.cambiar(c)
  })
  api.get('/usuarios', async (c) =>
    c.json((await c.env.DB.prepare('SELECT ' + publicos + ' FROM usuarios ORDER BY id').all()).results),
  )
  api.post('/usuarios', async (c) => {
    const d = c.get('datos'),
      credencial = c.env.local ? await c.env.local.cifrar(d.clave) : null
    const fila = await consulta(
      c,
      `INSERT INTO usuarios(nombre,correo,rol,credencial) VALUES(?,?,'empleado',?) RETURNING ${publicos}`,
      cadena(d.nombre, 'Nombre', 70),
      email(d.correo),
      credencial,
    )
    return c.json(fila, 201)
  })
  api.patch('/usuarios/:id', async (c) => {
    const activo = c.get('datos').activo,
      id = entero(c.req.param('id'))
    exigir(typeof activo === 'boolean', 'Estado de cuenta inválido.')
    const fila = await consulta(
      c,
      `UPDATE usuarios SET activo=? WHERE id=? AND rol='empleado' RETURNING ${publicos}`,
      +activo,
      id,
    )
    exigir(fila, 'No se encontró la cuenta de empleado.', 404)
    if (!activo) c.env.local?.revocar(id)
    return c.json(fila)
  })
}
