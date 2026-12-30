
import FeatureLayer from 'esri/layers/FeatureLayer'
import type { Territorio } from '../types'

export interface TerritorioRepositoryOptions {
  url: string
  campoCodigo: string
  campoNombre: string
  campoOrden: string
}

export class TerritorioRepository {
  private readonly opciones: TerritorioRepositoryOptions
  private layerPromise: Promise<__esri.FeatureLayer> | null = null

  constructor (opciones: TerritorioRepositoryOptions) {
    this.opciones = opciones
  }

  private obtenerLayer (): Promise<__esri.FeatureLayer> {
    if (this.layerPromise) return this.layerPromise

    const layer: __esri.FeatureLayer = new FeatureLayer({
      url: this.opciones.url,
      outFields: [this.opciones.campoCodigo, this.opciones.campoNombre]
    })
    const promesa: Promise<__esri.FeatureLayer> = layer.load().then(() => layer)
    promesa.catch(() => { this.layerPromise = null }) // permite reintentar tras un fallo
    this.layerPromise = promesa
    return promesa
  }

  
  async listar (): Promise<Territorio[]> {
    return await this.consultar(null)
  }

  async listarQueIntersectan (geometria: __esri.Geometry): Promise<Territorio[]> {
    return await this.consultar(geometria)
  }

  private async consultar (geometria: __esri.Geometry | null): Promise<Territorio[]> {
    const { campoCodigo, campoNombre, campoOrden } = this.opciones
    const layer = await this.obtenerLayer()

    const query = layer.createQuery()
    query.where = '1=1'
    query.outFields = [campoCodigo, campoNombre]
    query.returnGeometry = true
    query.orderByFields = [`${campoOrden} ASC`]

    if (geometria) {
      query.geometry = geometria
      query.spatialRelationship = 'intersects'
      query.outSpatialReference = geometria.spatialReference
    }

    const resultado = await layer.queryFeatures(query)
    const territorios: Territorio[] = []

    resultado.features.forEach(feature => {
      const codigo = feature.attributes[campoCodigo]
      const nombre = feature.attributes[campoNombre]

      if (codigo == null || !feature.geometry) return

      const codigoTxt = String(codigo).trim()
      territorios.push({
        codigo: codigoTxt,
        nombre: nombre != null ? String(nombre).trim() : codigoTxt,
        geometry: feature.geometry
      })
    })

    return territorios
  }
}
