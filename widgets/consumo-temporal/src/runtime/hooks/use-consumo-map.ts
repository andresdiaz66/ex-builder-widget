
import { React } from 'jimu-core'
import type { ConsumoRepository } from '../data/consumo-repository'
import type { ManzanaRepository } from '../data/manzana-repository'
import type { MapRenderer } from '../services/map-renderer'
import { consultarManzanasDelAmbito } from '../services/spatial-service'
import type { Clase, Servicio, Territorio } from '../types'

const { useState, useEffect } = React

interface Params {
  view: __esri.MapView | null
  renderer: MapRenderer | null
  manzanaRepo: ManzanaRepository
  consumoRepo: ConsumoRepository | null
  /** Sector, UPL o null (null = extensión visible del mapa) */
  territorio: Territorio | null
  periodo: string
  servicio: Servicio
  clase: Clase
}

export const useConsumoMap = ({
  view,
  renderer,
  manzanaRepo,
  consumoRepo,
  territorio,
  periodo,
  servicio,
  clase
}: Params) => {
  const [cargando, setCargando] = useState(false)
  const [mensaje, setMensaje] = useState('Seleccione un servicio y un periodo.')
  const [totalManzanas, setTotalManzanas] = useState(0)

  useEffect(() => {
    if (!view || !renderer || !consumoRepo || !periodo) {
      setCargando(false)
      return
    }

    
    let cancelado = false

    const actualizar = async () => {
      try {
        setCargando(true)
        setMensaje('Consultando manzanas...')

        const manzanas = await consultarManzanasDelAmbito(manzanaRepo, view, territorio)
        if (cancelado) return

        if (manzanas.length === 0) {
          renderer.limpiarConsumo()
          setTotalManzanas(0)
          setMensaje('No se encontraron manzanas en el ámbito seleccionado.')
          return
        }

        setMensaje('Consultando información de consumo...')

        const consumos = await consumoRepo.consultarConsumos(
          manzanas.map(m => m.codman),
          periodo
        )
        if (cancelado) return

        const { total, conConsumo } = renderer.dibujarConsumo(manzanas, consumos, {
          periodo,
          servicio,
          clase
        })

        setTotalManzanas(total)
        setMensaje(
          `Periodo ${periodo}: ${total} manzanas consultadas, ` +
          `${conConsumo} con consumo y ${total - conConsumo} sin información.`
        )
      } catch (error) {
        console.error('[Consumo] Error actualizando el mapa:', error)
        if (!cancelado) {
          setMensaje(
            error instanceof Error ? error.message : 'Error de autenticación o consulta.'
          )
        }
      } finally {
        if (!cancelado) setCargando(false)
      }
    }

    void actualizar()
    return () => { cancelado = true }
  }, [view, renderer, manzanaRepo, consumoRepo, territorio, periodo, servicio, clase])

  return { cargando, mensaje, totalManzanas }
}
