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
  fecha,
  usarPausa,
} from './comun.jsx'

export function Movimientos() {
  const [q, buscar] = useState(''),
    [tipo, filtrar] = useState('')
  const texto = usarPausa(q)
  return (
    <>
      <Titulo
        acciones={
          <a href="#registrar" className="boton primario">
            <span aria-hidden="true">+</span> Registrar movimiento
          </a>
        }
      >
        Movimientos
      </Titulo>
      <div className="filtros">
        <Buscar valor={q} cambiar={buscar} />
        <select aria-label="Tipo de movimiento" value={tipo} onChange={(e) => filtrar(e.target.value)}>
          <option value="">Todos los movimientos</option>
          <option value="entrada">Entradas</option>
          <option value="salida">Salidas</option>
        </select>
        {(tipo || q) && (
          <button
            className="link"
            onClick={() => {
              filtrar('')
              buscar('')
            }}
          >
            Limpiar
          </button>
        )}
      </div>
      {texto !== q ? (
        <p role="status">Buscando…</p>
      ) : (
        <Historial key={tipo + ':' + texto} q={texto} tipo={tipo} />
      )}
    </>
  )
}
export function Historial({ producto = '', q = '', tipo = '' }) {
  const [pagina, paginar] = useState(1)
  const [datos, espera] = usarDatos('movimientos?' + new URLSearchParams({ producto, q, tipo, pagina }))
  if (espera) return espera
  if (!datos.total)
    return <Vacio titulo={q || tipo ? 'Sin coincidencias' : 'Sin movimientos registrados'} />
  return (
    <>
      <table>
        <caption>Registro de entradas y salidas</caption>
        <thead>
          <tr>
            <th>Fecha</th>
            {!producto && <th>Producto</th>}
            <th>Motivo</th>
            <th>Responsable</th>
            <th className="num">Cantidad</th>
            <th className="num">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {datos.items.map((m) => (
            <tr key={m.producto + '-' + m.id}>
              <td>{fecha(m.fecha)}</td>
              {!producto && (
                <td className="nombre">
                  {m.archivado ? m.nombre : <a href={'#producto/' + m.producto}>{m.nombre}</a>}
                  <small>
                    {m.codigo}
                    {m.archivado ? ' · Eliminado' : ''}
                  </small>
                </td>
              )}
              <td data-t="Motivo">{m.motivo}</td>
              <td data-t="Responsable">{m.autor}</td>
              <td className={'num ' + (m.cambio < 0 ? 'bajo' : 'positivo')} data-t="Cantidad">
                {m.cambio > 0 ? '+' : ''}
                {numero(m.cambio)} {m.unidad}
              </td>
              <td className="num" data-t="Saldo">
                {numero(m.saldo)} {m.unidad}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Paginas datos={datos} cambiar={paginar} unidad="movimiento" />
    </>
  )
}
function Selector({ elegir, admin }) {
  const [q, buscar] = useState(''),
    [pagina, paginar] = useState(1)
  const texto = usarPausa(q)
  const [datos, espera] = usarDatos('productos?' + new URLSearchParams({ q: texto, limite: 10, pagina }))
  return (
    <div className="limitado">
      <h2>Selecciona un producto</h2>
      <Buscar
        valor={q}
        cambiar={(v) => {
          buscar(v)
          paginar(1)
        }}
      />
      {espera ||
        (q !== texto ? (
          <p role="status">Buscando…</p>
        ) : datos.total ? (
          <>
            <ul className="opciones">
              {datos.items.map((p) => (
                <li key={p.id}>
                  <button onClick={() => elegir(p.id)}>
                    <span>
                      {p.nombre}
                      <small>{p.codigo}</small>
                    </span>
                    <span>
                      {numero(p.stock)} {p.unidad}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Paginas datos={datos} cambiar={paginar} />
          </>
        ) : (
          <Vacio titulo={q ? 'Sin coincidencias' : 'Aún no hay productos'}>
            {!q && admin && <a href="#nuevo">Registrar producto</a>}
          </Vacio>
        ))}
    </div>
  )
}
export function NuevoMovimiento({ id, config, admin, hecho }) {
  const [actual, elegir] = useState(id)
  const [p, espera] = usarDatos(actual ? 'productos/' + actual : null)
  return (
    <div className="limitado">
      <Titulo volver={['movimientos', 'Movimientos']}>Registrar movimiento</Titulo>
      {espera ||
        (p ? (
          <Registro key={p.id} {...{ p, config, hecho, elegir }} />
        ) : (
          <Selector {...{ elegir, admin }} />
        ))}
    </div>
  )
}
function Registro({ p, config, hecho, elegir }) {
  const [tipo, cambiar] = useState('entrada'),
    [valor, cuanto] = useState('')
  const [folio] = useState(() => crypto.randomUUID())
  const estado = usarEnvio()
  const paso = config.fraccionables.includes(p.unidad) ? '0.001' : '1'
  const resultado = p.stock + (tipo === 'entrada' ? 1 : -1) * Math.round(Number(valor) * 1000)
  function guardar(e) {
    e.preventDefault()
    const d = campos(e.currentTarget)
    estado.enviar(async () => {
      await api('movimientos', 'POST', { ...d, producto: p.id, folio })
      hecho('Movimiento registrado.', 'producto/' + p.id)
    })
  }
  return (
    <form className="vertical" onSubmit={guardar}>
      <div className="entre">
        <div>
          <h2>{p.nombre}</h2>
          <small>
            {p.codigo} · Saldo actual de {numero(p.stock)} {p.unidad}
          </small>
        </div>
        <button type="button" className="link" onClick={() => elegir(null)}>
          Cambiar producto
        </button>
      </div>
      <fieldset>
        <legend>Tipo de movimiento</legend>
        <div className="acciones">
          {['entrada', 'salida'].map((t) => (
            <label className="radio" key={t}>
              <input
                name="tipo"
                type="radio"
                value={t}
                checked={tipo === t}
                onChange={() => cambiar(t)}
              />
              {t === 'entrada' ? 'Entrada' : 'Salida'}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="rejilla">
        <label>
          Cantidad ({p.unidad})
          <input
            name="cantidad"
            type="number"
            inputMode="decimal"
            value={valor}
            onChange={(e) => cuanto(e.target.value)}
            min={paso}
            step={paso}
            max={tipo === 'salida' ? p.stock / 1000 : 999999999.999 - p.stock / 1000}
            required
          />
        </label>
        <label>
          Motivo o referencia
          <input name="motivo" maxLength="140" required />
        </label>
      </div>
      <output aria-live="polite" className={resultado < 0 ? 'bajo' : ''}>
        {resultado < 0
          ? 'Existencias insuficientes'
          : 'Nuevo saldo de ' + numero(resultado) + ' ' + p.unidad}
      </output>
      <Guardar estado={estado} texto={'Registrar ' + tipo} cancelar="movimientos" />
    </form>
  )
}
