import { readFileSync, writeFileSync } from 'node:fs'
import { clave, cantidad, producto } from '../api/validacion.js'
import { randomUUID } from 'node:crypto'
const grupos=[], articulos=[], operaciones=[]
let grupo, zona, prefijo, indice
let semilla=271226
function azar(hasta){
  semilla=(Math.imul(semilla,1664525)+1013904223)>>>0
  return Math.floor(semilla/4294967296*hasta)
}
function instante(dia) {
  const fecha=new Date(Date.UTC(2026,10,17+dia,13+azar(9),azar(60),azar(60)))
  return fecha.toISOString()
}
const dias=Array.from({length:40},(_,i)=>i).filter(i=>{
  const d=new Date(Date.UTC(2026,10,17+i))
  return d.getUTCDay()!==0 && (d.getUTCMonth()!==11 || ![8,25].includes(d.getUTCDate()))
})
for (const linea of readFileSync('inventario/catalogo.txt','utf8').split(/\r?\n/)){
  if (!linea || linea.startsWith('#')) continue
  if (linea.startsWith('@')){
    ;[prefijo,grupo,zona]=linea.slice(1).split('|')
    grupos.push([grupo,clave(grupo)]);indice=0
    continue
  }
  const [nombre,unidad,precio,minimo,final]=linea.split('|')
  const codigo=prefijo+'-'+String(++indice).padStart(3,'0')
  const ubicacion=zona+'-'+String(Math.ceil(indice/2)).padStart(2,'0')
  const ficha=producto({nombre,codigo,ubicacion,unidad,precio,minimo,categoria:grupos.length})
  const meta=cantidad(final,unidad,'Saldo final')
  const paso=['m','kg','m²','L'].includes(unidad)?250:1000
  const ventas=prefijo==='MOT'?1+azar(3):3+azar(6)
  const tope=Math.max(1,Math.round(Number(minimo)*1000/paso*0.68))
  const salidas=Array.from({length:ventas},()=>paso*(1+azar(tope)))
  const suma=salidas.reduce((a,b)=>a+b,0)
  const reponer=ventas>=3 || azar(3)===1
  const llegada=reponer?Math.max(paso,Math.floor((suma+meta)*0.45/paso)*paso):0
  let saldo=suma+meta-llegada
  const inicial=saldo
  const secuencia=[]
  for (let i=0;i<ventas;i++){
    if(salidas[i]>saldo || (i===Math.floor(ventas/2)&&!secuencia.some(v=>v>0))){
      if(llegada && !secuencia.some(v=>v>0)){secuencia.push(llegada);saldo+=llegada}
    }
    secuencia.push(-salidas[i]);saldo-=salidas[i]
  }
  if(saldo!==meta || inicial<=0)throw Error(codigo)
  articulos.push([...ficha.slice(0,3),clave(grupo),...ficha.slice(4),inicial,instante(-1)])
  saldo=inicial
  secuencia.forEach((cambio,i)=>{
    saldo+=cambio
    if(saldo<0)throw Error(codigo)
    const fecha=instante(dias[Math.floor((i+azar(100)/100)*dias.length/secuencia.length)])
    operaciones.push({codigo,fecha,cambio,saldo,folio:randomUUID()})
  })
}
operaciones.sort((a,b)=>a.fecha.localeCompare(b.fecha))
let compra=312,venta=1840
const movimientos=operaciones.map(({codigo,fecha,cambio,saldo,folio})=>{
  const motivo=cambio>0?'Reposición · remisión RC-'+(++compra):'Venta en mostrador · FV-'+(++venta)
  return [codigo,fecha,cambio,motivo,folio,saldo]
})
writeFileSync('inventario/lote.json',JSON.stringify({grupos,articulos,movimientos}))
console.log(grupos.length,articulos.length,movimientos.length)
