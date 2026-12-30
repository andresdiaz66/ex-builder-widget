//   UPL -> reinicia sector
//   Servicio -> reinicia clase si deja de ser válida
import { TODAS_LAS_UPL, TODOS_LOS_SECTORES } from '../config'
import { obtenerClasesDisponibles } from '../domain/consumo-rules'
import type { Clase, Servicio } from '../types'

export interface FiltrosState {
  uplCodigo: string
  sectorCodigo: string
  servicio: Servicio
  clase: Clase
  periodo: string
  reproduciendo: boolean
}

export type FiltrosAction =
  | { type: 'UPL_SELECCIONADA', codigo: string }
  | { type: 'SECTOR_SELECCIONADO', codigo: string }
  | { type: 'SERVICIO_SELECCIONADO', servicio: Servicio }
  | { type: 'CLASE_SELECCIONADA', clase: Clase }
  | { type: 'PERIODO_SELECCIONADO', periodo: string } // acción del usuario: pausa la reproducción
  | { type: 'PERIODO_ESTABLECIDO', periodo: string } // acción del sistema: no pausa
  | { type: 'REPRODUCCION_INICIADA' }
  | { type: 'REPRODUCCION_PAUSADA' }

export const estadoInicial: FiltrosState = {
  uplCodigo: TODAS_LAS_UPL,
  sectorCodigo: TODOS_LOS_SECTORES,
  servicio: 'energia',
  clase: 'residencial',
  periodo: '',
  reproduciendo: false
}

export const filtrosReducer = (
  estado: FiltrosState,
  accion: FiltrosAction
): FiltrosState => {
  switch (accion.type) {
    case 'UPL_SELECCIONADA':
      return {
        ...estado,
        uplCodigo: accion.codigo,
        sectorCodigo: TODOS_LOS_SECTORES,
        reproduciendo: false
      }

    case 'SECTOR_SELECCIONADO':
      return { ...estado, sectorCodigo: accion.codigo, reproduciendo: false }

    case 'SERVICIO_SELECCIONADO': {
      const claseValida = obtenerClasesDisponibles(accion.servicio).includes(estado.clase)
      return {
        ...estado,
        servicio: accion.servicio,
        clase: claseValida ? estado.clase : 'residencial',
        reproduciendo: false
      }
    }

    case 'CLASE_SELECCIONADA':
      return { ...estado, clase: accion.clase, reproduciendo: false }

    case 'PERIODO_SELECCIONADO':
      return { ...estado, periodo: accion.periodo, reproduciendo: false }

    case 'PERIODO_ESTABLECIDO':
      return { ...estado, periodo: accion.periodo }

    case 'REPRODUCCION_INICIADA':
      return { ...estado, reproduciendo: true }

    case 'REPRODUCCION_PAUSADA':
      return { ...estado, reproduciendo: false }

    default:
      return estado
  }
}
