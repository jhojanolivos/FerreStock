import { sqliteTable, text, integer, index, uniqueIndex, check } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

const id = () => integer('id').primaryKey({ autoIncrement: true })
const required = (name) => text(name).notNull()
const revision = () => integer('version').notNull().default(1)
export const config = sqliteTable('config', {
  id: integer('id').primaryKey(),
  nombre: required('nombre'),
})
export const categorias = sqliteTable('categorias', {
  id: id(),
  nombre: required('nombre'),
  clave: required('clave').unique(),
  version: revision(),
})
export const productos = sqliteTable(
  'productos',
  {
    id: id(),
    codigo: required('codigo'),
    nombre: required('nombre'),
    busqueda: required('busqueda'),
    categoria: integer('categoria')
      .notNull()
      .references(() => categorias.id),
    unidad: required('unidad'),
    ubicacion: required('ubicacion'),
    precio: integer('precio').notNull(),
    minimo: integer('minimo').notNull(),
    inicial: integer('inicial').notNull(),
    version: revision(),
    archivado: integer('archivado').notNull().default(0),
    creado: required('creado'),
    autor: required('autor'),
  },
  (t) => [
    uniqueIndex('codigo_activo')
      .on(t.codigo)
      .where(sql`archivado=0`),
    index('por_categoria').on(t.categoria),
    check('importes_validos', sql`precio>=0 and minimo>=0 and inicial>=0`),
  ],
)
export const movimientos = sqliteTable(
  'movimientos',
  {
    id: id(),
    producto: integer('producto')
      .notNull()
      .references(() => productos.id),
    fecha: required('fecha'),
    autor: required('autor'),
    cambio: integer('cambio').notNull(),
    motivo: required('motivo'),
    folio: required('folio').unique(),
    saldo: integer('saldo').notNull(),
  },
  (t) => [index('kardex').on(t.producto, t.id), check('saldo_valido', sql`saldo>=0 and cambio<>0`)],
)

export const usuarios = sqliteTable(
  'usuarios',
  {
    id: id(),
    correo: required('correo').unique(),
    nombre: required('nombre'),
    rol: required('rol'),
    activo: integer('activo').notNull().default(1),
    identidad: text('identidad').unique(),
    credencial: text('credencial'),
  },
  (t) => [
    uniqueIndex('administrador_unico')
      .on(t.rol)
      .where(sql`rol='admin'`),
  ],
)
