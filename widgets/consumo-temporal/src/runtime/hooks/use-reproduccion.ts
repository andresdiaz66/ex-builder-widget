import { React } from 'jimu-core'
import { TIEMPO_REPRODUCCION_MS } from '../config'

const { useEffect } = React

interface Params {
  reproduciendo: boolean
  periodos: string[]
  periodo: string
  cargando: boolean
  onAvanzar: (periodo: string) => void
  onFin: () => void
}


export const useReproduccion = ({
  reproduciendo,
  periodos,
  periodo,
  cargando,
  onAvanzar,
  onFin
}: Params) => {
  useEffect(() => {
    if (!reproduciendo || periodos.length === 0 || cargando) return

    const timer = window.setTimeout(() => {
      const indice = periodos.indexOf(periodo)

      if (indice < 0 || indice >= periodos.length - 1) {
        onFin()
      } else {
        onAvanzar(periodos[indice + 1])
      }
    }, TIEMPO_REPRODUCCION_MS)

    return () => window.clearTimeout(timer)
  }, [reproduciendo, periodos, periodo, cargando, onAvanzar, onFin])
}
