// Tipos de dominio compartidos por todas las capas.

export type Servicio = 'energia' | 'gas' | 'acueducto'
export type Clase = 'residencial' | 'comercial' | 'industrial' | 'oficial' | 'especial'

export interface ConfiguracionSimbologia {
  unidad: string
  limites: number[]
}

export interface Consumo {
  consumo_promedio: number
  consumo_minimo: number
  consumo_maximo: number
  cantidad_cuentas: number
}


export interface Territorio {
  codigo: string
  nombre: string
  geometry: __esri.Geometry
}

export interface ManzanaGeometria {
  oid: number
  codman: string
  geometry: __esri.Geometry
}

export interface ContextoDibujo {
  periodo: string
  servicio: Servicio
  clase: Clase
}

export interface ResultadoDibujo {
  total: number
  conConsumo: number
}

export interface OpcionSelect {
  valor: string
  etiqueta: string
}
