import { useState } from 'react'
import {
  api,
  usarDatos,
  usarEnvio,
  Guardar,
  campos,
  Titulo,
  Buscar,
  Vacio,
  Paginas,
  numero,
  pesos,
  usarPausa,
} from './comun.jsx'
import { Historial } from './movimientos.jsx'

function Opciones({ categorias }) {
  return categorias?.map((c) => (
    <option key={c.id} value={c.id}>
      {c.nombre}
    </option>
  ))
}
function Saldo({ p }) {
  return (
    <span className={p.stock <= p.minimo ? 'bajo' : ''}>
      {numero(p.stock)} {p.unidad}
      {p.stock <= p.minimo && <small>{p.stock ? 'Reponer' : 'Agotado'}</small>}
    </span>
  )
}
export function Inventario({ admin }) {
  const [q, buscar] = useState(''),
    [categoria, agrupar] = useState(''),
    [estado, filtrar] = useState(''),
    [pagina, paginar] = useState(1)
  const texto = usarPausa(q)
  const [categorias, cargando] = usarDatos('categorias')
  const [datos, espera] = usarDatos(
    'productos?' + new URLSearchParams({ q: texto, categoria, estado, pagina }),
  )
  const filtro = !!(q || categoria || estado)
  function limpiar() {
    buscar('')
    agrupar('')
    filtrar('')
    paginar(1)
  }
  return (
    <>
      <Titulo
        acciones={
          <>
            {admin ? (
              <a className="boton primario" href="#nuevo">
                <span aria-hidden="true">+</span> Nuevo producto
              </a>
            ) : (
              <a className="boton primario" href="#registrar">
                Registrar movimiento
              </a>
            )}
          </>
        }
      >
        Inventario
      </Titulo>
      <div className="filtros">
        <Buscar
          valor={q}
          cambiar={(v) => {
            buscar(v)
            paginar(1)
          }}
        />
        <select
          aria-label="Categoría"
          value={categoria}
          onChange={(e) => {
            agrupar(e.target.value)
            paginar(1)
          }}
        >
          <option value="">Todas las categorías</option>
          <Opciones categorias={categorias} />
        </select>
        <select
          aria-label="Estado de existencias"
          value={estado}
          onChange={(e) => {
            filtrar(e.target.value)
            paginar(1)
          }}
        >
          <option value="">Todas las existencias</option>
          <option value="disponible">Sobre el mínimo</option>
          <option value="bajo">Por reponer</option>
          <option value="agotado">Agotados</option>
        </select>
        {filtro && (
          <button className="link" onClick={limpiar}>
            Limpiar
          </button>
        )}
      </div>
      {cargando ||
        espera ||
        (texto !== q ? (
          <p role="status">Buscando…</p>
        ) : (
          <>
            <table className="productos">
              <caption>Existencias por producto</caption>
              <thead>
                <tr>
                  {[
                    'Código',
                    'Producto',
                    'Categoría',
                    'Ubicación',
                    'Existencias',
                    'Precio unitario',
                    '',
                  ].map((v, i) => (
                    <th key={i} className={i >= 4 ? 'num' : ''}>
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {datos.items.map((p) => (
                  <tr key={p.id}>
                    <td className="codigo">{p.codigo}</td>
                    <td className="nombre">
                      <a href={'#producto/' + p.id}>{p.nombre}</a>
                    </td>
                    <td data-t="Categoría">{p.grupo}</td>
                    <td data-t="Ubicación">{p.ubicacion || '—'}</td>
                    <td className="num" data-t="Existencias">
                      <Saldo p={p} />
                    </td>
                    <td className="num" data-t="Precio">
                      {pesos(p.precio)}
                    </td>
                    <td className="num">
                      <a href={'#registrar/' + p.id} aria-label={'Registrar movimiento de ' + p.nombre}>
                        Mover
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!datos.total &&
              (filtro ? (
                <Vacio titulo="Sin coincidencias">
                  <button className="link" onClick={limpiar}>
                    Quitar filtros
                  </button>
                </Vacio>
              ) : (
                <Vacio imagen titulo="Aún no hay productos">
                  {admin ? (
                    <a href="#nuevo">Registrar el primer producto</a>
                  ) : (
                    <p>El administrador puede agregar productos.</p>
                  )}
                </Vacio>
              ))}
            <Paginas datos={datos} cambiar={paginar} />
          </>
        ))}
    </>
  )
}
export function FormularioProducto({ id, config, hecho }) {
  const [p, carga] = usarDatos(id ? 'productos/' + id : null)
  const [categorias, espera] = usarDatos('categorias')
  if (carga || espera) return carga || espera
  return <Editor p={p} config={config} categorias={categorias} hecho={hecho} />
}
function Editor({ p, config, categorias, hecho }) {
  const [unidad, elegir] = useState(p?.unidad || 'und')
  const [cat, cambiar] = useState(p?.categoria || categorias[0]?.id || 'nueva')
  const [integradas, agregar] = useState(categorias)
  const estado = usarEnvio()
  const paso = config.fraccionables.includes(unidad) ? '0.001' : '1'
  function guardar(e) {
    e.preventDefault()
    const d = campos(e.currentTarget)
    estado.enviar(async () => {
      if (cat === 'nueva') {
        const nueva = await api('categorias', 'POST', { nombre: d.nueva })
        agregar([...integradas, nueva])
        cambiar(nueva.id)
        d.categoria = nueva.id
      }
      delete d.nueva
      d.unidad = unidad
      if (p) d.version = p.version
      const r = await api(p ? 'productos/' + p.id : 'productos', p ? 'PUT' : 'POST', d)
      hecho(p ? 'Cambios guardados.' : 'Producto registrado.', 'producto/' + r.id)
    })
  }
  return (
    <div className="limitado">
      <Titulo volver={['inventario', 'Inventario']}>{p ? 'Editar producto' : 'Nuevo producto'}</Titulo>
      <form className="vertical" onSubmit={guardar}>
        <section className="rejilla">
          <label>
            Código o referencia
            <input
              name="codigo"
              required
              maxLength="40"
              pattern="[a-zA-Z0-9][a-zA-Z0-9._\/\-]*"
              title="Usa letras, números, punto, barra o guion."
              defaultValue={p?.codigo}
            />
          </label>
          <label>
            Nombre del producto
            <input name="nombre" required maxLength="110" defaultValue={p?.nombre} />
          </label>
          <label>
            Categoría
            <select name="categoria" value={cat} onChange={(e) => cambiar(e.target.value)}>
              <Opciones categorias={integradas} />
              <option value="nueva">Crear nueva categoría</option>
            </select>
          </label>
          {cat === 'nueva' && (
            <label>
              Nombre de la categoría
              <input name="nueva" required maxLength="60" />
            </label>
          )}
          <label>
            Ubicación (opcional)
            <input name="ubicacion" maxLength="50" defaultValue={p?.ubicacion} />
          </label>
        </section>
        <section className="rejilla">
          <label>
            Unidad de medida
            <select name="unidad" disabled={!!p} value={unidad} onChange={(e) => elegir(e.target.value)}>
              {Object.entries(config.unidades).map(([k, v]) => (
                <option key={k} value={k}>
                  {v} ({k})
                </option>
              ))}
            </select>
          </label>
          <label>
            Precio de venta (COP)
            <input
              name="precio"
              type="number"
              min="0"
              max="999999999999"
              step="1"
              inputMode="numeric"
              required
              defaultValue={p?.precio}
            />
          </label>
          {!p && (
            <label>
              Existencias iniciales
              <input
                name="inicial"
                type="number"
                min="0"
                max="999999999.999"
                step={paso}
                inputMode="decimal"
                required
                defaultValue="0"
              />
            </label>
          )}
          <label>
            Existencias mínimas
            <input
              name="minimo"
              type="number"
              min="0"
              max="999999999.999"
              step={paso}
              inputMode="decimal"
              required
              defaultValue={p ? p.minimo / 1000 : 0}
            />
          </label>
        </section>
        <Guardar
          estado={estado}
          texto={p ? 'Guardar cambios' : 'Guardar producto'}
          cancelar={p ? 'producto/' + p.id : 'inventario'}
        />
      </form>
    </div>
  )
}
export function Ficha({ id, admin, hecho }) {
  const [p, espera] = usarDatos('productos/' + id)
  const [confirmar, pedir] = useState(false),
    estado = usarEnvio()
  if (espera) return espera
  return (
    <>
      <Titulo
        volver={['inventario', 'Inventario']}
        acciones={
          <>
            {admin && (
              <a className="boton" href={'#editar/' + id}>
                Editar
              </a>
            )}
            <a className="boton primario" href={'#registrar/' + id}>
              Registrar movimiento
            </a>
          </>
        }
      >
        {p.nombre}
      </Titulo>
      <dl className="ficha">
        {[
          ['Código', p.codigo],
          ['Categoría', p.grupo],
          ['Ubicación', p.ubicacion || 'Sin asignar'],
          ['Precio de venta', pesos(p.precio)],
          ['Mínimo', numero(p.minimo) + ' ' + p.unidad],
          ['Existencias', <Saldo p={p} />],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <h2>Historial del producto</h2>
      <Historial producto={id} />
      {admin && p.stock === 0 && (
        <section className="peligro">
          {confirmar ? (
            <>
              <p>¿Eliminar {p.nombre} del inventario? Se conservará su historial.</p>
              {estado.aviso}
              <div className="acciones">
                <button
                  className="borrar"
                  disabled={estado.ocupado}
                  onClick={() =>
                    estado.enviar(async () => {
                      await api('productos/' + id, 'DELETE', { version: p.version })
                      hecho('Producto eliminado.', 'inventario')
                    })
                  }
                >
                  Confirmar eliminación
                </button>
                <button onClick={() => pedir(false)}>Cancelar</button>
              </div>
            </>
          ) : (
            <button className="link borrar" onClick={() => pedir(true)}>
              Eliminar producto
            </button>
          )}
        </section>
      )}
    </>
  )
}
