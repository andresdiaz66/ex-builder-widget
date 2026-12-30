
import Graphic from 'esri/Graphic'
import GraphicsLayer from 'esri/layers/GraphicsLayer'
import { COLORES_RANGOS } from '../config'
import { obtenerConfiguracion, obtenerIndiceRango } from '../domain/consumo-rules'
import type {
  Consumo,
  ContextoDibujo,
  ManzanaGeometria,
  ResultadoDibujo
} from '../types'
import { proyectar } from './spatial-service'

const SIMBOLO_LIMITE_UPL = {
  type: 'simple-fill',
  color: [0, 0, 0, 0],
  outline: { type: 'simple-line', color: [255, 128, 0, 255], width: 2.5, style: 'solid' }
} as __esri.SimpleFillSymbolProperties

const SIMBOLO_LIMITE_SECTOR = {
  type: 'simple-fill',
  color: [0, 0, 0, 0],
  outline: { type: 'simple-line', color: [200, 0, 120, 255], width: 2, style: 'dash' }
} as __esri.SimpleFillSymbolProperties

export class MapRenderer {
  private readonly view: __esri.MapView
  private readonly capaConsumo: __esri.GraphicsLayer
  private readonly capaUpl: __esri.GraphicsLayer
  private readonly capaSector: __esri.GraphicsLayer

  constructor (view: __esri.MapView) {
    this.view = view

    this.capaConsumo = new GraphicsLayer({
      title: 'Consumo promedio por manzana',
      listMode: 'show'
    })
    this.capaUpl = new GraphicsLayer({ title: 'Límite UPL seleccionada', listMode: 'hide' })
    this.capaSector = new GraphicsLayer({ title: 'Límite sector catastral', listMode: 'hide' })

    
    view.map.add(this.capaConsumo)
    view.map.add(this.capaUpl)
    view.map.add(this.capaSector)
  }

  destruir (): void {
    this.view.map.remove(this.capaSector)
    this.view.map.remove(this.capaUpl)
    this.view.map.remove(this.capaConsumo)
  }

  dibujarLimiteUpl (geometria: __esri.Geometry | null): void {
    this.dibujarLimite(this.capaUpl, geometria, SIMBOLO_LIMITE_UPL)
  }

  dibujarLimiteSector (geometria: __esri.Geometry | null): void {
    this.dibujarLimite(this.capaSector, geometria, SIMBOLO_LIMITE_SECTOR)
  }

  limpiarConsumo (): void {
    this.capaConsumo.removeAll()
  }

  async irA (geometria: __esri.Geometry): Promise<void> {
    const extent = geometria.extent
    if (!extent) return

    try {
      const extentEnVista = (await proyectar(extent, this.view.spatialReference)) as __esri.Extent
      await this.view.goTo(extentEnVista.expand(1.2), { duration: 800 })
    } catch (error) {
      
      if ((error as Error)?.name !== 'AbortError') {
        console.error('[Consumo] Error al acercar el mapa:', error)
      }
    }
  }

  dibujarConsumo (
    manzanas: ManzanaGeometria[],
    consumos: Map<string, Consumo>,
    contexto: ContextoDibujo
  ): ResultadoDibujo {
    const { periodo, servicio, clase } = contexto
    const { unidad, limites } = obtenerConfiguracion(servicio, clase)

    let conConsumo = 0
    const graphics: __esri.Graphic[] = manzanas.map(manzana => {
      const consumo = consumos.get(manzana.codman)

      let color: number[] = [0, 0, 0, 0]
      let tieneInformacion = false

      if (consumo && Number.isFinite(consumo.consumo_promedio)) {
        const indice = obtenerIndiceRango(consumo.consumo_promedio, limites)
        if (indice >= 0) {
          color = COLORES_RANGOS[indice]
          tieneInformacion = true
        }
      }
      if (consumo) conConsumo++

      return new Graphic({
        geometry: manzana.geometry,

        attributes: {
          codman: manzana.codman,
          periodo,
          servicio,
          clase,
          unidad,
          consumo_promedio: consumo?.consumo_promedio ?? null,
          consumo_minimo: consumo?.consumo_minimo ?? null,
          consumo_maximo: consumo?.consumo_maximo ?? null,
          cantidad_cuentas: consumo?.cantidad_cuentas ?? null
        },

        symbol: {
          type: 'simple-fill',
          color: tieneInformacion ? color : [0, 0, 0, 0],
          outline: {
            type: 'simple-line',
            color: tieneInformacion ? [100, 100, 100, 120] : [120, 120, 120, 220],
            width: tieneInformacion ? 0.35 : 0.7
          }
        } as __esri.SimpleFillSymbolProperties,

        popupTemplate: {
          title: 'Manzana {codman}',
          content: [
            {
              type: 'fields',
              fieldInfos: [
                { fieldName: 'periodo', label: 'Periodo' },
                { fieldName: 'servicio', label: 'Servicio' },
                { fieldName: 'clase', label: 'Clase de servicio' },
                {
                  fieldName: 'consumo_promedio',
                  label: `Consumo promedio (${unidad})`,
                  format: { digitSeparator: true, places: 2 }
                },
                {
                  fieldName: 'consumo_minimo',
                  label: `Consumo mínimo (${unidad})`,
                  format: { digitSeparator: true, places: 2 }
                },
                {
                  fieldName: 'consumo_maximo',
                  label: `Consumo máximo (${unidad})`,
                  format: { digitSeparator: true, places: 2 }
                },
                {
                  fieldName: 'cantidad_cuentas',
                  label: 'Cantidad de cuentas',
                  format: { digitSeparator: true, places: 0 }
                }
              ]
            }
          ]
        }
      })
    })

    this.capaConsumo.removeAll()
    this.capaConsumo.addMany(graphics)

    return { total: manzanas.length, conConsumo }
  }

  private dibujarLimite (
    capa: __esri.GraphicsLayer,
    geometria: __esri.Geometry | null,
    simbolo: __esri.SimpleFillSymbolProperties
  ): void {
    capa.removeAll()
    if (!geometria) return
    capa.add(new Graphic({ geometry: geometria, symbol: simbolo }))
  }
}
