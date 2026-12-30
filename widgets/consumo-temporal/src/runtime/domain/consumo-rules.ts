
import {
  COLORES_RANGOS,
  ORDEN_CLASES,
  SIMBOLOGIA,
  TABLES
} from '../config'
import type { Clase, ConfiguracionSimbologia, Servicio } from '../types'

export const obtenerClasesDisponibles = (servicio: Servicio): Clase[] =>
  ORDEN_CLASES.filter(c => TABLES[servicio][c] !== undefined)

export const obtenerUrlTabla = (servicio: Servicio, clase: Clase): string | undefined =>
  TABLES[servicio][clase]

export const obtenerConfiguracion = (
  servicio: Servicio,
  clase: Clase
): ConfiguracionSimbologia => {
  const configuracion = SIMBOLOGIA[servicio][clase]
  if (configuracion) return configuracion

  console.warn(
    `[Consumo] Sin simbología para ${servicio}/${clase}; se usa la de la clase comercial.`
  )
  return SIMBOLOGIA[servicio].comercial
}

export const obtenerIndiceRango = (consumo: number, limites: number[]): number => {
  if (!Number.isFinite(consumo) || consumo < 0) return -1
  const indice = limites.findIndex(limite => consumo <= limite)
  return indice === -1 ? 4 : indice
}

export const obtenerEtiquetaRango = (limites: number[], indice: number): string => {
  const anterior = indice === 0 ? 0 : limites[indice - 1]
  const actual = limites[indice]

  if (indice === 0) return `0 – ${actual}`
  if (indice === 4) return `> ${anterior}`
  return `> ${anterior} – ${actual}`
}

export const colorCss = (indice: number): string => {
  const [r, g, b] = COLORES_RANGOS[indice]
  return `rgba(${r},${g},${b},1)`
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
]


export const formatPeriod = (value: string): string => {
  if (!/^\d{6}$/.test(value)) return value
  const year = value.substring(0, 4)
  const month = Number(value.substring(4, 6))
  return `${MESES[month - 1] ?? value} ${year}`
}
