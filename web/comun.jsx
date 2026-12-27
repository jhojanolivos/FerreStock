import { useEffect, useState } from 'react'
export async function api(ruta, metodo = 'GET', datos) {
  const r = await fetch('/api/' + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: datos === undefined ? undefined : JSON.stringify(datos),
  }).catch(() => {
    throw new Error('No hay conexión con FerreStock. Vuelve a intentarlo.')
  })
  const json = await r.json().catch(() => {
    throw new Error('No se recibió una respuesta válida. Recarga la página.')
  })
  if (!r.ok) {
    if (r.status === 401 && ruta !== 'sesion') window.location.reload()
    throw new Error(json.error || 'No se pudo completar la solicitud.')
  }
  return json
}
export function usarDatos(ruta, revision = 0) {
  const [estado, poner] = useState({})
  const [intento, reintentar] = useState(0)
  const clave = ruta + '#' + revision + '#' + intento
  useEffect(() => {
    if (!ruta) return
    let activo = true
    api(ruta)
      .then((datos) => activo && poner({ clave, datos }))
      .catch((e) => activo && poner({ clave, error: e.message }))
    return () => {
      activo = false
    }
  }, [clave])
  if (!ruta) return [null, null]
  if (estado.clave !== clave)
    return [
      null,
      <p role="status" className="espera">
        Cargando…
      </p>,
    ]
  if (estado.error)
    return [
      null,
      <div role="alert" className="error">
        {estado.error}{' '}
        <button className="link" onClick={() => reintentar(intento + 1)}>
          Reintentar
        </button>
      </div>,
    ]
  return [estado.datos, null]
}
export function usarEnvio() {
  const [error, fallo] = useState(''),
    [ocupado, cargando] = useState(false)
  async function enviar(accion) {
    if (ocupado) return
    fallo('')
    cargando(true)
    try {
      await accion()
    } catch (e) {
      fallo(e.message)
    } finally {
      cargando(false)
    }
  }
  return {
    enviar,
    ocupado,
    aviso: error ? (
      <p className="error" role="alert">
        {error}
      </p>
    ) : null,
  }
}
export const campos = (form) => Object.fromEntries(new FormData(form))
export const numero = (n) => (n / 1000).toLocaleString('es-CO', { maximumFractionDigits: 3 })
export const pesos = (n) => '$ ' + n.toLocaleString('es-CO')
export const fecha = (s) =>
  new Date(s).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  })
export const nombreRol = (u) => (u.rol === 'admin' ? 'Administrador' : 'Empleado')
export function Titulo({ children, acciones, volver }) {
  return (
    <>
      {volver && (
        <a className="volver" href={'#' + volver[0]}>
          {volver[1]}
        </a>
      )}
      <div className="titulo">
        <h1>{children}</h1>
        <div className="acciones">{acciones}</div>
      </div>
    </>
  )
}
export function Buscar({ valor, cambiar, rotulo = 'Buscar por nombre, código o ubicación' }) {
  return (
    <label className="buscar">
      <svg
        viewBox="0 0 24 24"
        width="21"
        height="21"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="7" />
        <path d="m15 15 6 6" />
      </svg>
      <input
        type="search"
        aria-label={rotulo}
        placeholder={rotulo}
        maxLength="110"
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
      />
    </label>
  )
}
export function usarPausa(valor) {
  const [v, actualizar] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => actualizar(valor), 200)
    return () => clearTimeout(t)
  }, [valor])
  return v
}
export function Paginas({ datos, cambiar, unidad = 'producto' }) {
  const { pagina, total, limite } = datos
  return (
    <div className="pie">
      <span>
        {total > limite
          ? (pagina - 1) * limite + 1 + '–' + Math.min(total, pagina * limite) + ' de '
          : ''}
        {total} {unidad}
        {total !== 1 ? 's' : ''}
      </span>
      {(total > limite || pagina > 1) && (
        <div className="acciones">
          <button disabled={pagina === 1} onClick={() => cambiar(pagina - 1)}>
            Anterior
          </button>
          <button disabled={pagina * limite >= total} onClick={() => cambiar(pagina + 1)}>
            Siguiente
          </button>
        </div>
      )}
    </div>
  )
}
export function Vacio({ titulo, children, imagen = false }) {
  return (
    <div className="vacio">
      {imagen && <img src="/caja.svg" width="260" height="148" alt="" />}
      <h2>{titulo}</h2>
      {children}
    </div>
  )
}
export function Clave({ actual = false, rotulo = 'Contraseña' }) {
  return (
    <label>
      {rotulo}
      <input
        type="password"
        required
        autoComplete={actual ? 'current-password' : 'new-password'}
        name={actual ? 'actual' : 'clave'}
        minLength={10}
        maxLength={128}
      />
      {!actual && <small>Mínimo 10 caracteres</small>}
    </label>
  )
}
export function Correo() {
  return (
    <label>
      Correo electrónico
      <input name="correo" type="email" autoComplete="username" required maxLength={160} />
    </label>
  )
}
export function Guardar({ estado, texto, cancelar }) {
  return (
    <>
      {estado.aviso}
      <div className="acciones">
        <button className="primario" disabled={estado.ocupado}>
          {estado.ocupado ? 'Guardando…' : texto}
        </button>
        {cancelar && (
          <a href={'#' + cancelar} className="boton">
            Cancelar
          </a>
        )}
      </div>
    </>
  )
}
