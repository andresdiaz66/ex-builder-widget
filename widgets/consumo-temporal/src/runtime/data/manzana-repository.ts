import FeatureLayer from 'esri/layers/FeatureLayer'
import { BATCH_SIZE, CAMPOS, MAX_VISIBLE_FEATURES } from '../config'
import { proyectar } from '../services/spatial-service'
import type { ManzanaGeometria } from '../types'
import { asegurarCredencial } from './auth'

interface ManzanaCache {
  codman: string
  geometry: __esri.Geometry
}

export class ManzanaRepository {
  private readonly layer: __esri.FeatureLayer
  private readonly cache = new Map<number, ManzanaCache>()
  private cacheWkid: number | null | undefined = undefined

  constructor (url: string) {
    this.layer = new FeatureLayer({ url, outFields: [CAMPOS.manzana] })
  }


  async consultarPorGeometria (
    geometria: __esri.Geometry,
    salidaSr: __esri.SpatialReference
  ): Promise<ManzanaGeometria[]> {
    await asegurarCredencial()
    await this.layer.load()

    
    if (this.cacheWkid !== salidaSr.wkid) {
      this.cache.clear()
      this.cacheWkid = salidaSr.wkid
    }

    const geometriaConsulta = await proyectar(geometria, this.layer.spatialReference)

    const query = this.layer.createQuery()
    query.where = '1=1'
    query.geometry = geometriaConsulta
    query.spatialRelationship = 'intersects'
    query.returnGeometry = false

    const objectIds = await this.layer.queryObjectIds(query)

    if (!objectIds || objectIds.length === 0) return []

    if (objectIds.length > MAX_VISIBLE_FEATURES) {
      throw new Error(
        `Hay ${objectIds.length} manzanas en el área de consulta (máximo ${MAX_VISIBLE_FEATURES}). ` +
        'Seleccione una UPL o un sector, o acérquese en el mapa.'
      )
    }

    const faltantes = objectIds.filter(oid => !this.cache.has(Number(oid)))

    for (let i = 0; i < faltantes.length; i += BATCH_SIZE) {
      const lote = faltantes.slice(i, i + BATCH_SIZE)

      const geometryQuery = this.layer.createQuery()
      geometryQuery.objectIds = lote
      geometryQuery.outFields = [this.layer.objectIdField, CAMPOS.manzana]
      geometryQuery.returnGeometry = true
      geometryQuery.outSpatialReference = salidaSr

      const resultado = await this.layer.queryFeatures(geometryQuery)

      resultado.features.forEach(feature => {
        const oid = Number(feature.attributes[this.layer.objectIdField])
        const codman = String(feature.attributes[CAMPOS.manzana] ?? '')

        if (!Number.isFinite(oid) || !codman || !feature.geometry) {
          console.warn('[Consumo] Geometría descartada:', {
            oid,
            codman,
            hasGeometry: !!feature.geometry
          })
          return
        }

        this.cache.set(oid, { codman, geometry: feature.geometry })
      })
    }

    const manzanas: ManzanaGeometria[] = []
    objectIds.forEach(oid => {
      const item = this.cache.get(Number(oid))
      if (item) {
        manzanas.push({ oid: Number(oid), codman: item.codman, geometry: item.geometry })
      }
    })
    return manzanas
  }
}
