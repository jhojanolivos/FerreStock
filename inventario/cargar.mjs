import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync, copyFileSync, constants } from 'node:fs'
import { conectar } from '../scripts/sqlite.js'
import { sentencias } from './lote.js'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const archivo='datos/inventario.sqlite'
mkdirSync('datos',{recursive:true})
conectar(archivo).close()
const db=new DatabaseSync(archivo)
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE')
try{
  const conteo=()=>db.prepare('SELECT (SELECT count(*) FROM categorias) categorias,(SELECT count(*) FROM productos) productos,(SELECT count(*) FROM movimientos) movimientos').get()
  if(Object.values(conteo()).some(Boolean)){
    console.log('Hay registros de inventario. No se modificaron los datos.')
    db.exec('ROLLBACK')
  }else{
    if(db.prepare('SELECT 1 FROM usuarios LIMIT 1').get()){
      copyFileSync(archivo,'datos/respaldo-antes-de-carga-'+Date.now()+'.sqlite',constants.COPYFILE_EXCL)
    }
    const lote=JSON.parse(readFileSync('inventario/lote.json','utf8'))
    for(const [sql,datos] of sentencias(lote))db.prepare(sql).run(datos)
    const n=conteo()
    if(n.categorias!==lote.grupos.length||n.productos!==lote.articulos.length||n.movimientos!==lote.movimientos.length)throw Error('La carga no coincide con el catálogo.')
    db.exec('COMMIT')
    console.log('Se cargó el inventario simulado.',n)
  }
} catch(error){
  db.exec('ROLLBACK')
  throw error
} finally{db.close()}
