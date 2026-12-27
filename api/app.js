import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import {
  ErrorCliente,
  exigir,
  cadena,
  clave,
  entero,
  cantidad,
  producto,
  unidades,
  fraccionables,
} from './validacion.js'

import { acceso, cuentas } from './cuentas.js'
const api = new Hono()
const db = (c) => c.env.DB
const uno = (c, sql, ...args) =>
  db(c)
    .prepare(sql)
    .bind(...args)
    .first()
const todos = async (c, sql, ...args) =>
  (
    await db(c)
      .prepare(sql)
      .bind(...args)
      .all()
  ).results
const id = (c) => entero(c.req.param('id'))
const existe = (objeto, mensaje = 'No se encontró el registro.') => {
  exigir(objeto, mensaje, 404)
  return objeto
}
const vigente = (fila) => {
  exigir(fila, 'El registro cambió o ya no existe. Vuelve a abrirlo.', 409)
  return fila
}
const fecha = () => new Date().toISOString()
const saldo =
  'COALESCE((SELECT saldo FROM movimientos WHERE producto=p.id ORDER BY id DESC LIMIT 1),p.inicial)'
const listado = `SELECT p.*, c.nombre AS grupo, ${saldo} AS stock FROM productos p
 JOIN categorias c ON p.categoria=c.id WHERE p.archivado=0`
const ficha = (c, n) =>
  uno(c, listado + ' AND p.id=?', n).then((r) => existe(r, 'Producto no encontrado.'))
api.use(
  '*',
  bodyLimit({ maxSize: 16384, onError: (c) => c.json({ error: 'Solicitud demasiado grande.' }, 413) }),
)
api.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store')

  if (!['GET', 'HEAD'].includes(c.req.method)) {
    const origen = c.req.header('origin')
    exigir(!origen || origen === new URL(c.req.url).origin, 'Origen de solicitud no permitido.', 403)
    exigir(
      c.req.header('content-type')?.split(';')[0].trim() === 'application/json',
      'Se requiere JSON.',
      415,
    )
    let datos
    try {
      datos = await c.req.json()
    } catch {
      throw new ErrorCliente('JSON inválido.')
    }
    exigir(datos && typeof datos === 'object' && !Array.isArray(datos), 'Se esperaba un objeto.')
    c.set('datos', datos)
  }
  return acceso(c, next)
})
cuentas(api)
api.get('/config', async (c) =>
  c.json({
    nombre: (await uno(c, 'SELECT nombre FROM config WHERE id=1'))?.nombre ?? '',
    unidades,
    fraccionables,
  }),
)
api.put('/config', async (c) => {
  const nombre = cadena(c.get('datos').nombre, 'Nombre del negocio', 60, true)
  return c.json(
    await uno(
      c,
      'INSERT INTO config(id,nombre) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET nombre=excluded.nombre RETURNING nombre',
      nombre,
    ),
  )
})
api.get('/categorias', async (c) =>
  c.json(
    await todos(
      c,
      `SELECT c.id,c.nombre,c.version,
  count(p.id) AS total,count(CASE WHEN p.archivado=0 THEN 1 END) AS activos FROM categorias c
  LEFT JOIN productos p ON p.categoria=c.id GROUP BY c.id ORDER BY c.clave`,
    ),
  ),
)
api.get('/categorias/:id', async (c) =>
  c.json(existe(await uno(c, 'SELECT id,nombre,version FROM categorias WHERE id=?', id(c)))),
)
api.post('/categorias', async (c) => {
  const nombre = cadena(c.get('datos').nombre, 'Categoría', 60)
  return c.json(
    await uno(
      c,
      'INSERT INTO categorias(nombre,clave) VALUES(?,?) RETURNING id,nombre,version',
      nombre,
      clave(nombre),
    ),
    201,
  )
})
api.put('/categorias/:id', async (c) => {
  const d = c.get('datos'),
    nombre = cadena(d.nombre, 'Categoría', 60)
  const fila = await uno(
    c,
    'UPDATE categorias SET nombre=?,clave=?,version=version+1 WHERE id=? AND version=? RETURNING id,nombre,version',
    nombre,
    clave(nombre),
    id(c),
    entero(d.version),
  )
  return c.json(vigente(fila))
})
api.delete('/categorias/:id', async (c) => {
  const fila = await uno(
    c,
    'DELETE FROM categorias WHERE id=? AND version=? RETURNING id',
    id(c),
    entero(c.get('datos').version),
  )
  return c.json(vigente(fila))
})
api.get('/productos', async (c) => {
  const { q = '', categoria, estado = '', pagina = 1, limite = 30 } = c.req.query()
  const n = entero(pagina, 'Página', 1, 1000000),
    tam = entero(limite, 'Límite', 1, 100)
  const filtros = ['instr(busqueda,?)>0'],
    args = [clave(cadena(q, 'Búsqueda', 110, true))]
  if (categoria) {
    filtros.push('categoria=?')
    args.push(entero(categoria))
  }
  const estados = { bajo: 'stock<=minimo', agotado: 'stock=0', disponible: 'stock>minimo' }
  if (estado) {
    exigir(Object.hasOwn(estados, estado), 'Filtro desconocido.')
    filtros.push(estados[estado])
  }
  const sql = ' FROM (' + listado + ') WHERE ' + filtros.join(' AND ')
  const { total } = await uno(c, 'SELECT count(*) AS total' + sql, ...args)
  const items = await todos(
    c,
    'SELECT *' + sql + ' ORDER BY nombre COLLATE NOCASE,id LIMIT ? OFFSET ?',
    ...args,
    tam,
    (n - 1) * tam,
  )
  return c.json({ items, total, pagina: n, limite: tam })
})
api.get('/productos/:id', async (c) => c.json(await ficha(c, id(c))))
api.post('/productos', async (c) => {
  const d = c.get('datos'),
    campos = producto(d)
  const fila = await uno(
    c,
    `INSERT INTO productos(codigo,nombre,busqueda,categoria,unidad,ubicacion,precio,minimo,inicial,creado,autor)
   VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING id`,
    ...campos,
    cantidad(d.inicial, d.unidad, 'Existencia inicial'),
    fecha(),
    c.get('usuario').correo,
  )
  return c.json(await ficha(c, fila.id), 201)
})
api.put('/productos/:id', async (c) => {
  const d = c.get('datos'),
    actual = await ficha(c, id(c))
  exigir(!('stock' in d || 'inicial' in d), 'Usa una entrada o salida para cambiar existencias.')
  vigente(
    await uno(
      c,
      `UPDATE productos SET codigo=?,nombre=?,busqueda=?,categoria=?,unidad=?,ubicacion=?,precio=?,minimo=?,version=version+1
    WHERE id=? AND version=? AND archivado=0 RETURNING id`,
      ...producto(d, actual.unidad),
      actual.id,
      entero(d.version),
    ),
  )
  return c.json(await ficha(c, actual.id))
})
api.delete('/productos/:id', async (c) => {
  const n = id(c),
    version = entero(c.get('datos').version)
  const fila = await uno(
    c,
    `UPDATE productos AS p SET archivado=1,version=version+1 WHERE id=? AND version=? AND archivado=0 AND ${saldo}=0 RETURNING id`,
    n,
    version,
  )
  exigir(fila, 'Solo puedes eliminar un producto vigente con saldo cero. Revisa su ficha.', 409)
  return c.json(fila)
})
api.post('/movimientos', async (c) => {
  const d = c.get('datos'),
    p = await ficha(c, entero(d.producto))
  exigir(['entrada', 'salida'].includes(d.tipo), 'Selecciona entrada o salida.')
  const cambio = cantidad(d.cantidad, p.unidad, 'Cantidad', false) * (d.tipo === 'entrada' ? 1 : -1)
  const motivo = cadena(d.motivo, 'Motivo', 140)
  exigir(
    typeof d.folio === 'string' && /^[0-9a-f-]{36}$/i.test(d.folio),
    'Identificador de movimiento inválido.',
  )
  // El saldo se lee y valida en la misma sentencia que escribe el movimiento.
  const fila = await uno(
    c,
    `INSERT INTO movimientos(producto,fecha,cambio,motivo,folio,autor,saldo)
    SELECT id,?,?,?,?,?,${saldo}+? FROM productos p WHERE p.id=? AND archivado=0
    AND ${saldo}+? BETWEEN 0 AND 999999999999 RETURNING *`,
    fecha(),
    cambio,
    motivo,
    d.folio,
    c.get('usuario').correo,
    cambio,
    p.id,
    cambio,
  )
  exigir(
    fila,
    cambio < 0
      ? 'Existencias insuficientes. Actualiza el saldo.'
      : 'El saldo excede el límite o el producto fue eliminado.',
    409,
  )
  return c.json(fila, 201)
})
api.get('/movimientos', async (c) => {
  const { producto, tipo, q = '', pagina = 1 } = c.req.query()
  const n = entero(pagina, 'Página', 1, 1000000)
  const args = [clave(cadena(q, 'Búsqueda', 110, true))],
    filtros = ['instr(busqueda,?)>0']
  if (producto) {
    filtros.push('producto=?')
    args.push(entero(producto))
  }
  if (tipo) {
    exigir(['entrada', 'salida'].includes(tipo), 'Tipo desconocido.')
    filtros.push(tipo === 'entrada' ? 'cambio>0' : 'cambio<0')
  }
  const sql = ` FROM (SELECT m.id,m.producto,m.fecha,m.cambio,m.saldo,m.motivo,m.autor,p.codigo,p.nombre,p.unidad,p.busqueda,p.archivado
   FROM movimientos m JOIN productos p ON p.id=m.producto UNION ALL
   SELECT 0,id,creado,inicial,inicial,'Saldo inicial',autor,codigo,nombre,unidad,busqueda,archivado FROM productos WHERE inicial>0)
   WHERE ${filtros.join(' AND ')}`
  const { total } = await uno(c, 'SELECT count(*) AS total' + sql, ...args)
  const items = await todos(
    c,
    'SELECT *' + sql + ' ORDER BY fecha DESC,id DESC,producto DESC LIMIT 30 OFFSET ?',
    ...args,
    (n - 1) * 30,
  )
  return c.json({ items, total, pagina: n, limite: 30 })
})
export function manejarError(error, c) {
  if (
    error instanceof ErrorCliente ||
    (error.name === 'ErrorCliente' && error.status >= 400 && error.status < 500)
  )
    return c.json({ error: error.message }, error.status)
  const msg = String(error.message)
  if (/UNIQUE constraint/i.test(msg)) {
    const aviso = msg.includes('usuarios')
      ? 'La cuenta ya existe.'
      : msg.includes('categorias')
        ? 'Ya existe esa categoría.'
        : msg.includes('folio')
          ? 'El movimiento ya fue registrado. Revisa el historial.'
          : 'Ya existe un producto con ese código.'
    return c.json({ error: aviso }, 409)
  }
  if (/FOREIGN KEY/i.test(msg))
    return c.json(
      { error: 'La categoría está en uso o ya no existe. Revisa los productos asociados.' },
      409,
    )
  console.error(error)
  return c.json({ error: 'No se pudo completar la operación. Vuelve a intentarlo.' }, 500)
}
api.onError(manejarError)
api.notFound((c) => c.json({ error: 'Ruta no encontrada.' }, 404))
export default api
