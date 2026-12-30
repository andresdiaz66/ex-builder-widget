import FeatureLayer from 'esri/layers/FeatureLayer'
import { BATCH_SIZE } from '../config'
import type { Consumo } from '../types'
import { asegurarCredencial } from './auth'

const CAMPOS_CONSUMO = [
  'codman',
  'periodo',
  'consumo_promedio',
  'consumo_minimo',
  'consumo_maximo',
  'cantidad_cuentas'
]


export class ConsumoRepository {
  private readonly layer: __esri.FeatureLayer

  constructor (url: string) {
    this.layer = new FeatureLayer({ url, outFields: CAMPOS_CONSUMO })
  }

  async listarPeriodos (): Promise<string[]> {
    await asegurarCredencial()
    await this.layer.load()

    const query = this.layer.createQuery()
    query.where = 'periodo IS NOT NULL'
    query.outFields = ['periodo']
    query.returnGeometry = false
    query.returnDistinctValues = true
    query.orderByFields = ['periodo ASC']

    const resultado = await this.layer.queryFeatures(query)

    return Array.from(
      new Set<string>(
        resultado.features
          .map(f => String(f.attributes.periodo))
          .filter(p => /^\d{6}$/.test(p))
      )
    ).sort()
  }

  async consultarConsumos (
    codigos: string[],
    periodo: string
  ): Promise<Map<string, Consumo>> {
    // El periodo se interpola en el WHERE: solo se acepta YYYYMM
    if (!/^\d{6}$/.test(periodo)) {
      throw new Error(`Periodo inválido: ${periodo}`)
    }

    await asegurarCredencial()

    const consumoMap = new Map<string, Consumo>()
    const unicos = Array.from(new Set(codigos))

    for (let i = 0; i < unicos.length; i += BATCH_SIZE) {
      const lote = unicos.slice(i, i + BATCH_SIZE)
      const inValues = lote.map(c => `'${c.replace(/'/g, "''")}'`).join(',')

      const query = this.layer.createQuery()
      query.where = `periodo = '${periodo}' AND codman IN (${inValues})`
      query.outFields = CAMPOS_CONSUMO
      query.returnGeometry = false

      const resultado = await this.layer.queryFeatures(query)

      resultado.features.forEach(feature => {
        const a = feature.attributes
        const codman = String(a.codman)
        if (consumoMap.has(codman)) return

        consumoMap.set(codman, {
          consumo_promedio: Number(a.consumo_promedio),
          consumo_minimo: Number(a.consumo_minimo),
          consumo_maximo: Number(a.consumo_maximo),
          cantidad_cuentas: Number(a.cantidad_cuentas)
        })
      })
    }

    return consumoMap
  }
}
