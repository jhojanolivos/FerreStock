import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { conectar } from '../scripts/sqlite.js'
import { local } from '../scripts/acceso-local.js'
import '../scripts/build.js'
const { default: app } = await import('../dist/server/index.js')

const admin = { 'oai-authenticated-user-id': 'u1', 'oai-authenticated-user-email': 'admin@example.test' }
const empleado = {
  'oai-authenticated-user-id': 'u2',
  'oai-authenticated-user-email': 'empleado@example.test',
}
const articulo = {
  nombre: 'Puntilla de acero',
  codigo: 'P-1',
  precio: 600,
  categoria: 1,
  minimo: 1,
  unidad: 'und',
  ubicacion: 'Estante C',
}
const entrada = (cantidad = 3, tipo = 'entrada') => ({
  producto: 1,
  cantidad,
  tipo,
  motivo: 'Conteo',
  folio: randomUUID(),
})
function entorno(t, esLocal = false, archivo) {
  const env = { DB: conectar(archivo), local: esLocal ? local : undefined }
  t.after(() => env.DB.close())
  async function pedir(ruta, metodo = 'GET', datos, esperado = 200, cabeceras = esLocal ? {} : admin) {
    const r = await app.fetch(
      new Request('https://inventario.test/api/' + ruta, {
        method: metodo,
        headers: { 'content-type': 'application/json', ...cabeceras },
        body: datos === undefined ? undefined : JSON.stringify(datos),
      }),
      env,
    )
    const valor = await r.json()
    assert.equal(r.status, esperado, metodo + ' ' + ruta + ' ' + JSON.stringify(valor))
    return { valor, cookie: r.headers.get('set-cookie')?.split(';')[0] }
  }
  async function preparar(inicial = 0, unidad = 'und') {
    await pedir('categorias', 'POST', { nombre: 'Aceros' }, 201)
    return (await pedir('productos', 'POST', { ...articulo, inicial, unidad }, 201)).valor
  }
  return { pedir, preparar, env }
}
test('Categorías | crear, leer, renombrar y eliminar', async (t) => {
  const { pedir } = entorno(t)
  await pedir('categorias', 'POST', { nombre: 'Fijación' }, 201)
  assert.equal((await pedir('categorias/1')).valor.nombre, 'Fijación')
  await pedir('categorias', 'POST', { nombre: ' fijacion ' }, 409)
  await pedir('categorias/1', 'PUT', { nombre: 'Fijaciones', version: 1 })
  await pedir('categorias/1', 'DELETE', { version: 2 })
  await pedir('categorias/1', 'GET', undefined, 404)
})
test('Productos | CRUD completo y control de versiones', async (t) => {
  const { pedir, preparar } = entorno(t)
  await preparar()
  await pedir('productos/1', 'PUT', { ...articulo, precio: 100, version: 1 })
  assert.equal((await pedir('productos/1')).valor.precio, 100)
  await pedir('productos/1', 'PUT', { ...articulo, version: 1 }, 409)
  await pedir('productos/1', 'DELETE', { version: 2 })
  await pedir('productos/1', 'GET', undefined, 404)
})
test('Integridad | código repetido, categoría en uso y saldo positivo', async (t) => {
  const { pedir, preparar } = entorno(t)
  await preparar(1)
  await pedir('productos', 'POST', { ...articulo, codigo: 'p-1', inicial: 3 }, 409)
  await pedir('categorias/1', 'DELETE', { version: 1 }, 409)
  await pedir('productos/1', 'DELETE', { version: 1 }, 409)
})
test('Validación | rechaza precio negativo, fracciones inválidas y cambios directos de saldo', async (t) => {
  const { pedir, preparar } = entorno(t)
  await preparar()
  await pedir('productos', 'POST', { ...articulo, precio: -5, inicial: 0 }, 400)
  await pedir('movimientos', 'POST', entrada(0.7), 400)
  await pedir('productos/1', 'PUT', { ...articulo, version: 1, stock: 30 }, 400)
  await pedir('productos/1', 'PUT', { ...articulo, unidad: 'm', version: 1 }, 400)
})
test('Movimientos | decimales, autor, saldo inicial e historial tras eliminar', async (t) => {
  const { pedir, preparar } = entorno(t)
  await preparar('1,225', 'kg')
  await pedir('movimientos', 'POST', entrada(0.075), 201)
  assert.equal((await pedir('productos/1')).valor.stock, 1300)
  await pedir('movimientos', 'POST', entrada(1.3, 'salida'), 201)
  await pedir('productos/1', 'DELETE', { version: 1 })
  const h = (await pedir('movimientos?producto=1')).valor
  assert.equal(h.total, 3)
  assert.equal(h.items[0].saldo, 0)
  assert.equal(h.items[0].autor, admin['oai-authenticated-user-email'])
})
test('Movimientos | evita sobregiros y doble registro', async (t) => {
  const { pedir, preparar } = entorno(t)
  await preparar(3)
  const d = entrada(1, 'salida')
  await pedir('movimientos', 'POST', d, 201)
  await pedir('movimientos', 'POST', d, 409)
  await pedir('movimientos', 'POST', entrada(3, 'salida'), 409)
  assert.equal((await pedir('productos/1')).valor.stock, 2000)
})
test('Búsqueda | filtra por ubicación, nombre, código, categoría y existencias', async (t) => {
  const { pedir, preparar } = entorno(t)
  await preparar(1)
  for (const q of ['ESTANTE', 'P-1', 'puntílla'])
    assert.equal(
      (await pedir('productos?estado=bajo&categoria=1&q=' + encodeURIComponent(q))).valor.total,
      1,
    )
  for (const filtro of ['estado=agotado', 'q=%25', 'q=123', 'categoria=8'])
    assert.equal((await pedir('productos?' + filtro)).valor.total, 0)
})
test('Permisos | acceso privado, empleado, suspensión y bloqueo de escritura externa', async (t) => {
  const { pedir, preparar } = entorno(t)
  await pedir('productos', 'GET', undefined, 401, {})
  await preparar()
  await pedir('productos', 'GET', undefined, 403, empleado)
  await pedir(
    'usuarios',
    'POST',
    { nombre: 'Prueba', correo: empleado['oai-authenticated-user-email'] },
    201,
  )
  await pedir('productos', 'GET', undefined, 200, empleado)
  await pedir('movimientos', 'POST', entrada(), 201, empleado)
  await pedir('productos/1', 'DELETE', { version: 1 }, 403, empleado)
  await pedir('usuarios', 'GET', undefined, 403, empleado)
  await pedir('usuarios/2', 'PATCH', { activo: false })
  await pedir('productos', 'GET', undefined, 403, empleado)
  await pedir('categorias', 'POST', { nombre: 'Otra' }, 403, { ...admin, origin: 'https://otro.test' })
})
test('Acceso local | creación única, contraseña incorrecta, inicio y cierre de sesión', async (t) => {
  const { pedir } = entorno(t, true)
  const datos = { nombre: 'Prueba', correo: 'cuenta@example.test', clave: randomUUID() }
  assert.equal((await pedir('sesion')).valor.inicial, true)
  const { cookie } = await pedir('sesion', 'POST', datos)
  await pedir('sesion', 'POST', datos, 409)
  await pedir('sesion', 'POST', { correo: datos.correo, clave: 'incorrecta' }, 401)
  await pedir('productos', 'GET', undefined, 200, { cookie })
  await pedir('sesion', 'DELETE', {}, 200, { cookie })
  await pedir('productos', 'GET', undefined, 401, { cookie })
})
test('Persistencia | conserva existencias al cerrar y reabrir SQLite', async (t) => {
  const carpeta = mkdtempSync(resolve('tmp-ferrestock-')),
    ruta = resolve(carpeta, 'prueba.sqlite')
  const { preparar, env, pedir } = entorno(t, false, ruta)
  await preparar(8)
  env.DB.close()
  env.DB = conectar(ruta)
  assert.equal((await pedir('productos/1')).valor.stock, 8000)
  t.after(() => rmSync(carpeta, { recursive: true, force: true }))
})

test('Accesos locales | listado, alta, cambio de clave, suspensión y reactivación', async (t) => {
  const { pedir } = entorno(t, true)
  const adminLocal = { nombre: 'Responsable', correo: 'responsable@example.test', clave: randomUUID() }
  const datos = { nombre: 'Operador', correo: 'operador@example.test', clave: randomUUID() }
  const acceso = await pedir('sesion', 'POST', adminLocal)
  const cab = { cookie: acceso.cookie }
  const listar = async () => (await pedir('usuarios', 'GET', undefined, 200, cab)).valor
  assert.deepEqual((await listar()).map((u) => u.rol), ['admin'])
  await pedir('usuarios', 'POST', datos, 201, cab)
  const cuentas = await listar()
  assert.deepEqual(cuentas.map((u) => u.correo), [adminLocal.correo, datos.correo])
  for (const cuenta of cuentas) {
    assert.deepEqual(Object.keys(cuenta).sort(), ['activo', 'correo', 'id', 'nombre', 'rol'])
  }
  const entrar = (clave) => pedir('sesion', 'POST', { correo: datos.correo, clave })
  const empleadoLocal = await entrar(datos.clave)
  await pedir('usuarios', 'GET', undefined, 403, { cookie: empleadoLocal.cookie })
  await pedir('categorias', 'POST', { nombre: 'Acceso denegado' }, 403, { cookie: empleadoLocal.cookie })
  const nueva = randomUUID()
  await pedir('clave', 'PUT', { actual: datos.clave, clave: nueva }, 200, {
    cookie: empleadoLocal.cookie,
  })
  await pedir('productos', 'GET', undefined, 401, { cookie: empleadoLocal.cookie })
  const nuevaSesion = await entrar(nueva)
  await pedir('usuarios/2', 'PATCH', { activo: false }, 200, cab)
  assert.equal((await listar())[1].activo, 0)
  await pedir('productos', 'GET', undefined, 401, { cookie: nuevaSesion.cookie })
  await pedir('usuarios/2', 'PATCH', { activo: true }, 200, cab)
  assert.equal((await listar())[1].activo, 1)
})
test('Controles de entrada | solicitudes mal formadas y rutas inexistentes', async (t) => {
  const { pedir } = entorno(t)
  await pedir('categorias', 'POST', { nombre: '   ' }, 400)
  await pedir('productos', 'GET', undefined, 200)
  await pedir('productos?pagina=0', 'GET', undefined, 400)
  await pedir('productos/abc', 'GET', undefined, 400)
  await pedir('productos/999', 'GET', undefined, 404)
  await pedir('config', 'PUT', { nombre: 'FerreStock' })
  assert.equal((await pedir('config')).valor.nombre, 'FerreStock')
})
