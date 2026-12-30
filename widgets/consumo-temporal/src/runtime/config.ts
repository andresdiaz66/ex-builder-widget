// Constantes y configuración. 
import type { Clase, ConfiguracionSimbologia, Servicio } from './types'

export const SERVICE_URL =
  'https://serversig.habitatbogota.gov.co/arcgis/rest/services/SDHT_Direccion_Servicios_Publicos/SDHT_DSP_ConsumoPromedio_ServiciosPublicos/FeatureServer'
export const UPL_URL =
  'https://serversig.habitatbogota.gov.co/arcgis/rest/services/BDGC_SDHT/IDECA_Entidad_Territorial/FeatureServer/1'
export const SECTOR_URL =
  'https://serversig.habitatbogota.gov.co/arcgis/rest/services/BDGC_SDHT/IDECA_Entidad_Territorial/FeatureServer/4'
export const MANZANAS_URL = `${SERVICE_URL}/0`

export const CAMPOS = {
  upl: { codigo: 'codigo_upl', nombre: 'nombre' },
  sector: { codigo: 'scacodigo', nombre: 'scanombre' },
  manzana: 'mancodigo'
} as const


export const TODAS_LAS_UPL = 'TODAS'
export const TODOS_LOS_SECTORES = 'TODOS'

export const BATCH_SIZE = 200
export const MAX_VISIBLE_FEATURES = 6000
export const TIEMPO_REPRODUCCION_MS = 3500


export const UMBRAL_TRASLAPE_SECTOR = 0.01

export const ESTRATEGIA_PERTENENCIA: 'centroide' | 'interseccion' = 'centroide'


export const TABLES: Record<Servicio, Partial<Record<Clase, string>>> = {
  acueducto: {
    residencial: `${SERVICE_URL}/2`,
    comercial: `${SERVICE_URL}/1`,
    especial: `${SERVICE_URL}/7`,
    industrial: `${SERVICE_URL}/8`,
    oficial: `${SERVICE_URL}/9`
  },
  gas: {
    residencial: `${SERVICE_URL}/6`,
    comercial: `${SERVICE_URL}/5`,
    industrial: `${SERVICE_URL}/12`
  },
  energia: {
    residencial: `${SERVICE_URL}/4`,
    comercial: `${SERVICE_URL}/3`,
    industrial: `${SERVICE_URL}/10`,
    oficial: `${SERVICE_URL}/11`
  }
}

export const ORDEN_CLASES: Clase[] = [
  'residencial',
  'comercial',
  'industrial',
  'oficial',
  'especial'
]

export const ETIQUETAS_CLASE: Record<Clase, string> = {
  residencial: 'Residencial',
  comercial: 'Comercial',
  industrial: 'Industrial',
  oficial: 'Oficial',
  especial: 'Especial'
}

export const ETIQUETAS_SERVICIO: Record<Servicio, string> = {
  energia: 'Energía eléctrica',
  gas: 'Gas natural',
  acueducto: 'Acueducto'
}

export const COLORES_RANGOS = [
  [255, 255, 204, 210], // Amarillo claro
  [161, 218, 180, 210], // Verde claro
  [65, 182, 196, 210],  // Turquesa
  [44, 127, 184, 220],  // Azul
  [37, 52, 148, 120]    // Azul oscuro
]

type SimbologiaServicio =
  { comercial: ConfiguracionSimbologia } &
  Partial<Record<Clase, ConfiguracionSimbologia>>


export const SIMBOLOGIA: Record<Servicio, SimbologiaServicio> = {
  acueducto: {
    residencial: { unidad: 'm³', limites: [18, 26, 45, 109] },
    comercial: { unidad: 'm³', limites: [170, 710, 1700, 2900] },
    industrial: { unidad: 'm³', limites: [245, 875, 2000, 6800] },
    oficial: { unidad: 'm³', limites: [165, 515, 1085, 2305] },
    especial: { unidad: 'm³', limites: [150, 300, 900, 3000] }
  },
  energia: {
    residencial: { unidad: 'kWh', limites: [140, 240, 750, 4000] },
    comercial: { unidad: 'kWh', limites: [2000, 5000, 10000, 20000] },
    industrial: { unidad: 'kWh', limites: [160, 754, 4050, 13000] },
    oficial: { unidad: 'kWh', limites: [115, 300, 450, 930] }
  },
  gas: {
    residencial: { unidad: 'm³', limites: [10, 20, 50, 150] },
    comercial: { unidad: 'm³', limites: [500, 2500, 7000, 15000] },
    industrial: { unidad: 'm³', limites: [6000, 15000, 30000, 50000] }
  }
}
