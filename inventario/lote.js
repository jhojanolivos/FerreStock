// Las sentencias se ejecutan juntas en una transacción y solo sobre un catálogo vacío.
export function sentencias({grupos,articulos,movimientos}){
  const autor='Simulación · FerreStock'
  const bloque=(filas,sql)=>Array.from({length:Math.ceil(filas.length/80)},(_,i)=>[
    sql, JSON.stringify(filas.slice(i*80,(i+1)*80))
  ])
  return [
    ...bloque(grupos,`INSERT INTO categorias(nombre,clave)
      SELECT value->>0,value->>1 FROM json_each(?)`),
    ...bloque(articulos,`INSERT INTO productos(codigo,nombre,busqueda,categoria,unidad,ubicacion,precio,minimo,inicial,creado,autor)
      SELECT j.value->>0,j.value->>1,j.value->>2,c.id,j.value->>4,j.value->>5,
      j.value->>6,j.value->>7,j.value->>8,j.value->>9,'${autor}'
      FROM json_each(?) j JOIN categorias c ON c.clave=(j.value->>3) ORDER BY j.key`),
    ...bloque(movimientos,`INSERT INTO movimientos(producto,fecha,autor,cambio,motivo,folio,saldo)
      SELECT p.id,j.value->>1,'${autor}',j.value->>2,j.value->>3,j.value->>4,j.value->>5
      FROM json_each(?) j JOIN productos p ON p.codigo=(j.value->>0) AND p.archivado=0 ORDER BY j.key`)
  ]
}
