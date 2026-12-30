import { React } from 'jimu-core'
import type { ConsumoRepository } from '../data/consumo-repository'

const { useState, useEffect } = React

interface Estado {
  repo: ConsumoRepository | null
  periodos: string[]
  error: boolean
}

const SIN_PERIODOS: string[] = []


export const usePeriodos = (repo: ConsumoRepository | null) => {
  const [estado, setEstado] = useState<Estado>({
    repo: null,
    periodos: SIN_PERIODOS,
    error: false
  })

  useEffect(() => {
    if (!repo) return

    let cancelado = false

    const cargar = async () => {
      try {
        const periodos = await repo.listarPeriodos()
        if (!cancelado) setEstado({ repo, periodos, error: false })
      } catch (error) {
        console.error('[Consumo] Error consultando periodos:', error)
        if (!cancelado) setEstado({ repo, periodos: SIN_PERIODOS, error: true })
      }
    }

    void cargar()
    return () => { cancelado = true }
  }, [repo])


  const vigente = estado.repo === repo

  return {
    periodos: vigente ? estado.periodos : SIN_PERIODOS,
    cargando: repo !== null && !vigente,
    error: vigente && estado.error
  }
}
