
import { React } from 'jimu-core'
import { TODAS_LAS_UPL, UMBRAL_TRASLAPE_SECTOR } from '../config'
import type { TerritorioRepository } from '../data/territorio-repository'
import { filtrarSectoresPorTraslape } from '../services/spatial-service'
import type { Territorio } from '../types'

const { useState, useEffect } = React

interface Params {
  uplRepo: TerritorioRepository
  sectorRepo: TerritorioRepository
  uplCodigo: string
}

interface SectoresCargados {
  uplCodigo: string
  items: Territorio[]
  error: boolean
}

const SIN_TERRITORIOS: Territorio[] = []

export const useTerritorios = ({ uplRepo, sectorRepo, uplCodigo }: Params) => {
  const [upls, setUpls] = useState<Territorio[]>(SIN_TERRITORIOS)
  const [errorUpls, setErrorUpls] = useState(false)
  const [cargados, setCargados] = useState<SectoresCargados | null>(null)

  
  useEffect(() => {
    let cancelado = false

    const cargar = async () => {
      try {
        const lista = await uplRepo.listar()
        if (!cancelado) setUpls(lista)
      } catch (error) {
        console.error('[Consumo] Error cargando UPL:', error)
        if (!cancelado) setErrorUpls(true)
      }
    }

    void cargar()
    return () => { cancelado = true }
  }, [uplRepo])

  
  useEffect(() => {
    if (uplCodigo === TODAS_LAS_UPL) return

    const upl = upls.find(item => item.codigo === uplCodigo)
    if (!upl) return

    let cancelado = false

    const cargar = async () => {
      try {
        const candidatos = await sectorRepo.listarQueIntersectan(upl.geometry)
        const items = filtrarSectoresPorTraslape(
          candidatos,
          upl.geometry,
          UMBRAL_TRASLAPE_SECTOR
        )
        if (!cancelado) setCargados({ uplCodigo, items, error: false })
      } catch (error) {
        console.error('[Consumo] Error cargando sectores catastrales:', error)
        if (!cancelado) setCargados({ uplCodigo, items: SIN_TERRITORIOS, error: true })
      }
    }

    void cargar()
    return () => { cancelado = true }
  }, [uplCodigo, upls, sectorRepo])

  
  const vigentes =
    uplCodigo !== TODAS_LAS_UPL && cargados !== null && cargados.uplCodigo === uplCodigo
      ? cargados
      : null

  return {
    upls,
    errorUpls,
    sectores: vigentes ? vigentes.items : SIN_TERRITORIOS,
    errorSectores: vigentes ? vigentes.error : false,
    cargandoSectores: uplCodigo !== TODAS_LAS_UPL && vigentes === null
  }
}
