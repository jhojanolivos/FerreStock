import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
export function conectar(archivo = ':memory:') {
  const db = new DatabaseSync(archivo)
  db.exec(
    'PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS migraciones(nombre TEXT PRIMARY KEY)',
  )
  for (const nombre of readdirSync('drizzle')
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    if (db.prepare('SELECT 1 FROM migraciones WHERE nombre=?').get(nombre)) continue
    db.exec('BEGIN IMMEDIATE')
    try {
      db.exec(readFileSync('drizzle/' + nombre, 'utf8'))
      db.prepare('INSERT INTO migraciones VALUES(?)').run(nombre)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  return {
    prepare(sql) {
      const stmt = db.prepare(sql)
      const bind = (...args) => ({
        first: async () => stmt.get(...args) ?? null,
        all: async () => ({ results: stmt.all(...args) }),
      })
      return { ...bind(), bind }
    },
    close: () => db.close(),
  }
}
