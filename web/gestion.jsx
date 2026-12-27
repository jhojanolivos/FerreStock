import { useState } from 'react'
import {
  api,
  usarDatos,
  usarEnvio,
  campos,
  Guardar,
  Titulo,
  Clave,
  Correo,
  Vacio,
  nombreRol,
} from './comun.jsx'
export function Categorias({ admin, hecho }) {
  const [lista, espera] = usarDatos('categorias')
  const [editando, editar] = useState(null),
    [eliminar, confirmar] = useState(null)
  const estado = usarEnvio()
  function guardar(e) {
    e.preventDefault()
    const d = campos(e.currentTarget)
    estado.enviar(async () => {
      if (editando) await api('categorias/' + editando.id, 'PUT', { ...d, version: editando.version })
      else await api('categorias', 'POST', d)
      hecho(editando ? 'Categoría actualizada.' : 'Categoría creada.')
    })
  }
  return (
    <div className="limitado">
      <Titulo>Categorías</Titulo>
      {admin && (
        <form key={editando?.id || 0} onSubmit={guardar} className="linea">
          <label>
            {editando ? 'Editar categoría' : 'Nueva categoría'}
            <input name="nombre" maxLength="60" required defaultValue={editando?.nombre} />
          </label>
          <button disabled={estado.ocupado} className="primario">
            {editando ? 'Guardar cambios' : 'Crear categoría'}
          </button>
          {editando && (
            <button type="button" onClick={() => editar(null)}>
              Cancelar
            </button>
          )}
        </form>
      )}
      {estado.aviso}
      {espera ||
        (lista.length ? (
          <ul className="lista">
            {lista.map((c) => (
              <li key={c.id}>
                <div className="entre">
                  <div>
                    <strong>{c.nombre}</strong>
                    <small>
                      {c.activos} producto{c.activos === 1 ? '' : 's'}
                      {c.total > c.activos ? ' · Con historial' : ''}
                    </small>
                  </div>
                  {admin && (
                    <div className="acciones">
                      <button
                        className="link"
                        onClick={() => {
                          editar(c)
                          confirmar(null)
                          window.scrollTo(0, 0)
                          requestAnimationFrame(() =>
                            document.querySelector('input[name=nombre]')?.focus(),
                          )
                        }}
                      >
                        Editar
                      </button>
                      {!c.total && (
                        <button className="link borrar" onClick={() => confirmar(c.id)}>
                          Eliminar
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {eliminar === c.id && (
                  <div className="acciones">
                    <span>¿Eliminar esta categoría?</span>
                    <button
                      className="borrar"
                      disabled={estado.ocupado}
                      onClick={() =>
                        estado.enviar(async () => {
                          await api('categorias/' + c.id, 'DELETE', { version: c.version })
                          hecho('Categoría eliminada.')
                        })
                      }
                    >
                      Confirmar
                    </button>
                    <button onClick={() => confirmar(null)}>Cancelar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Vacio titulo="Sin categorías" />
        ))}
    </div>
  )
}
function Empleados({ local, hecho }) {
  const [lista, espera] = usarDatos('usuarios')
  const [nuevo, abrir] = useState(false)
  const estado = usarEnvio()
  function guardar(e) {
    e.preventDefault()
    const d = campos(e.currentTarget)
    estado.enviar(async () => {
      await api('usuarios', 'POST', d)
      hecho('Cuenta de empleado registrada.')
    })
  }
  return (
    <section>
      <div className="entre">
        <h2>Accesos</h2>
        <button onClick={() => abrir(!nuevo)}>{nuevo ? 'Cancelar' : 'Agregar empleado'}</button>
      </div>
      {nuevo && (
        <form onSubmit={guardar} className="vertical">
          <div className="rejilla">
            <label>
              Nombre completo
              <input name="nombre" required maxLength={70} />
            </label>
            <Correo />
            {local && <Clave rotulo="Contraseña inicial" />}
          </div>
          <button className="primario" disabled={estado.ocupado}>
            Guardar empleado
          </button>
        </form>
      )}
      {estado.aviso}
      {espera || (
        <ul className="lista">
          {lista.map((u) => (
            <li key={u.id} className="entre">
              <div>
                <strong>{u.nombre}</strong> · {nombreRol(u)}
                {!u.activo && ' · Inactivo'}
                <small>{u.correo}</small>
              </div>
              {u.rol === 'empleado' && (
                <button
                  className="link"
                  disabled={estado.ocupado}
                  onClick={() =>
                    estado.enviar(async () => {
                      await api('usuarios/' + u.id, 'PATCH', { activo: !u.activo })
                      hecho(u.activo ? 'Acceso desactivado.' : 'Acceso activado.')
                    })
                  }
                >
                  {u.activo ? 'Desactivar acceso' : 'Activar acceso'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
export function Ajustes({ sesion, config, admin, hecho }) {
  const estado = usarEnvio(),
    seguridad = usarEnvio()
  const { usuario, local } = sesion
  function cambiar(e) {
    e.preventDefault()
    const d = campos(e.currentTarget)
    seguridad.enviar(async () => {
      await api('clave', 'PUT', d)
      location.reload()
    })
  }
  function nombre(e) {
    e.preventDefault()
    const d = campos(e.currentTarget)
    estado.enviar(async () => {
      await api('config', 'PUT', d)
      hecho('Nombre guardado.')
    })
  }
  return (
    <div className="limitado cuenta">
      <Titulo>Mi cuenta</Titulo>
      <div className="entre">
        <div>
          <strong>{usuario.nombre}</strong> · {nombreRol(usuario)}
          <small>{usuario.correo}</small>
        </div>
          <button
            onClick={() =>
              seguridad.enviar(async () => {
                await api('sesion', 'DELETE', {})
                location.hash = 'inventario'
                location.reload()
              })
            }
          >
            Cerrar sesión
          </button>
      </div>
      {local && (
        <details>
          <summary>Cambiar contraseña</summary>
          <form onSubmit={cambiar} className="vertical">
            <div className="rejilla">
              <Clave actual rotulo="Contraseña actual" />
              <Clave rotulo="Nueva contraseña" />
            </div>
            <button className="primario" disabled={seguridad.ocupado}>
              Guardar y volver a ingresar
            </button>
          </form>
        </details>
      )}
      {seguridad.aviso}
      {admin && (
        <>
          <section>
            <form onSubmit={nombre} className="linea">
              <label>
                Nombre de la ferretería
                <input
                  name="nombre"
                  maxLength={60}
                  defaultValue={config.nombre || 'FerreStock'}
                  required
                />
              </label>
              <button>Guardar nombre</button>
            </form>
            {estado.aviso}
          </section>
          <Empleados {...{ local, hecho }} />
        </>
      )}
    </div>
  )
}
