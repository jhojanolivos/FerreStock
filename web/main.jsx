import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { api, usarDatos, usarEnvio, Clave, Correo, Guardar, campos } from './comun.jsx'
import { Inventario, FormularioProducto, Ficha } from './productos.jsx'
import { Movimientos, NuevoMovimiento } from './movimientos.jsx'
import { Categorias, Ajustes } from './gestion.jsx'

function Marca({ nombre }) {
  return (
    <a className="marca" href="#inventario">
      <img src="/marca.svg" alt="" width="41" height="41" />
      <span>
        {nombre || (
          <>
            Ferre<b>Stock</b>
          </>
        )}
      </span>
    </a>
  )
}
function Ingreso({ inicial }) {
  const estado = usarEnvio()
  function ingresar(e) {
    e.preventDefault()
    const datos = campos(e.currentTarget)
    if (!inicial) {
      datos.clave = datos.actual
      delete datos.actual
    }
    estado.enviar(async () => {
      await api('sesion', 'POST', datos)
      location.reload()
    })
  }
  return (
    <div className="acceso">
      <div className="entrada">
        <Marca />
        <h1>{inicial ? 'Crear administrador' : 'Iniciar sesión'}</h1>
        <form onSubmit={ingresar} className="vertical">
          {inicial && (
            <label>
              Nombre completo
              <input name="nombre" autoComplete="name" maxLength={70} required />
            </label>
          )}
          <Correo />
          <Clave actual={!inicial} />
          <Guardar estado={estado} texto={inicial ? 'Crear cuenta' : 'Ingresar'} />
        </form>
      </div>
      <img src="/caja.svg" className="dibujo" width="360" alt="" />
    </div>
  )
}
function App() {
  const [sesion, espera] = usarDatos('sesion')
  if (espera) return <main className="ancho">{espera}</main>
  if (!sesion.usuario) return <Ingreso inicial={sesion.inicial} />
  return <Panel sesion={sesion} />
}
function Panel({ sesion }) {
  const [ruta, ir] = useState(
      location.hash === '#contenido' ? 'inventario' : location.hash.slice(1) || 'inventario',
    ),
    [revision, refrescar] = useState(0)
  const [mensaje, avisar] = useState('')
  const [config, carga] = usarDatos('config', revision)
  const [vista, id] = ruta.split('/'),
    admin = sesion.usuario.rol === 'admin'
  const activa = ['nuevo', 'editar', 'producto'].includes(vista)
    ? 'inventario'
    : vista === 'registrar'
      ? 'movimientos'
      : vista
  useEffect(() => {
    const cambiar = () => {
      if (location.hash === '#contenido') {
        document.querySelector('main')?.focus()
        history.replaceState(null, '', '#' + ruta)
        return
      }
      ir(location.hash.slice(1) || 'inventario')
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus({ preventScroll: true })
    }
    window.addEventListener('hashchange', cambiar)
    return () => window.removeEventListener('hashchange', cambiar)
  }, [ruta])
  useEffect(() => {
    if (!mensaje) return
    const t = setTimeout(() => avisar(''), 4500)
    return () => clearTimeout(t)
  }, [mensaje])
  function hecho(texto, destino) {
    avisar(texto)
    if (destino) location.hash = destino
    if (!destino || ruta === destino) refrescar((n) => n + 1)
  }
  const vistas = {
    inventario: Inventario,
    producto: Ficha,
    movimientos: Movimientos,
    registrar: NuevoMovimiento,
    ajustes: Ajustes,
    categorias: Categorias,
    ...(admin ? { nuevo: FormularioProducto, editar: FormularioProducto } : {}),
  }
  const Vista = Object.hasOwn(vistas, vista) ? vistas[vista] : null
  return (
    <>
      <header>
        <div className="ancho barra">
          <Marca nombre={config?.nombre} />
          <nav aria-label="Principal">
            {['inventario', 'movimientos', 'categorias'].map((v, i) => (
              <a key={v} href={'#' + v} aria-current={activa === v ? 'page' : undefined}>
                {['Inventario', 'Movimientos', 'Categorías'][i]}
              </a>
            ))}
          </nav>
          <a className="ajustes" href="#ajustes" aria-current={vista === 'ajustes' ? 'page' : undefined}>
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M2 6h5m5 0h10M2 17h10m5 0h5" />
              <circle cx="9" cy="6" r="3" />
              <circle cx="15" cy="17" r="3" />
            </svg>
            Mi cuenta
          </a>
        </div>
      </header>
      <main id="contenido" className="ancho" tabIndex="-1">
        {mensaje && (
          <p role="status" className="exito">
            {mensaje}
          </p>
        )}
        {carga ||
          (Vista ? (
            <Vista key={ruta + revision} {...{ id, config, admin, sesion, hecho }} />
          ) : (
            <p>
              Esta página no está disponible. <a href="#inventario">Volver al inventario</a>
            </p>
          ))}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
