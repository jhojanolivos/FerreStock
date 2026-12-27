export class ErrorCliente extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ErrorCliente'
    this.status = status
  }
}
export function exigir(condicion, mensaje, status) {
  if (!condicion) throw new ErrorCliente(mensaje, status)
}
export function cadena(valor, campo, maximo, opcional = false) {
  exigir(typeof valor === 'string' && !/[\x00-\x1F\x7F]/.test(valor), campo + ': texto inválido.')
  const limpio = valor.trim().replace(/\s+/g, ' ')
  exigir(
    (opcional || limpio.length) && limpio.length <= maximo,
    campo + ': ' + (opcional ? 'máximo ' : 'entre 1 y ') + maximo + ' caracteres.',
  )
  return limpio
}
export function clave(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
export function entero(valor, campo = 'Identificador', min = 1, max = Number.MAX_SAFE_INTEGER) {
  exigir(
    ['string', 'number'].includes(typeof valor) &&
      /^\d+$/.test(String(valor)) &&
      +valor >= min &&
      +valor <= max,
    campo + ': valor entero fuera de rango.',
  )
  return Number(valor)
}
export const unidades = {
  und: 'Unidad',
  m: 'Metro',
  kg: 'Kilogramo',
  L: 'Litro',
  'm²': 'Metro cuadrado',
  caja: 'Caja',
  par: 'Par',
  juego: 'Juego',
  rollo: 'Rollo',
  gal: 'Galón',
}
export const fraccionables = ['m', 'kg', 'L', 'm²', 'gal']
export function cantidad(valor, unidad, campo, permiteCero = true) {
  exigir(['number', 'string'].includes(typeof valor), campo + ': cantidad inválida.')
  const texto = String(valor).trim().replace(',', '.')
  exigir(/^\d{1,9}(\.\d{1,3})?$/.test(texto), campo + ': usa hasta 9 enteros y 3 decimales.')
  const milesimas = Math.round(Number(texto) * 1000)
  exigir(permiteCero || milesimas > 0, campo + ': debe ser mayor que cero.')
  exigir(
    fraccionables.includes(unidad) || milesimas % 1000 === 0,
    'La unidad elegida requiere cantidades enteras.',
  )
  return milesimas
}
export function producto(d, unidadActual) {
  const codigo = cadena(d.codigo, 'Código', 40).toUpperCase()
  exigir(
    /^[A-Z0-9][A-Z0-9._\/-]*$/.test(codigo),
    'Usa letras sin tildes, números, punto, barra o guion en el código.',
  )
  const nombre = cadena(d.nombre, 'Nombre', 110)
  const categoria = entero(d.categoria, 'Categoría')
  const unidad = d.unidad
  exigir(
    typeof unidad === 'string' &&
      Object.hasOwn(unidades, unidad) &&
      (!unidadActual || unidad === unidadActual),
    'La unidad de medida no es válida o ha cambiado.',
  )
  const ubicacion = cadena(d.ubicacion ?? '', 'Ubicación', 50, true)
  return [
    codigo,
    nombre,
    clave([codigo, nombre, ubicacion].join(' ')),
    categoria,
    unidad,
    ubicacion,
    entero(d.precio, 'Precio en pesos', 0, 999999999999),
    cantidad(d.minimo, unidad, 'Mínimo'),
  ]
}
