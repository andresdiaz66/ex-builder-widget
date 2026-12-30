import { React } from 'jimu-core'
import { colorCss, obtenerEtiquetaRango } from '../domain/consumo-rules'
import type { ConfiguracionSimbologia } from '../types'

interface Props {
  configuracion: ConfiguracionSimbologia
}

export const Legend = ({ configuracion }: Props) => {
  const { unidad, limites } = configuracion
  const ultimo = limites[limites.length - 1]

  return (
    <div className="consumo-legend">
      <strong>Distribución del consumo</strong>

      <div className="consumo-legend-unit">Unidad: {unidad}</div>

      {limites.map((_, indice) => (
        <div className="consumo-legend-item" key={indice}>
          <span
            className="consumo-color"
            style={{ backgroundColor: colorCss(indice) }}
          />
          <span>{obtenerEtiquetaRango(limites, indice)} {unidad}</span>
        </div>
      ))}

      <div className="consumo-legend-item">
        <span
          className="consumo-color"
          style={{ backgroundColor: colorCss(limites.length) }}
        />
        <span>&gt; {ultimo} {unidad}</span>
      </div>

      <div className="consumo-legend-item">
        <span
          className="consumo-color"
          style={{
            backgroundColor: 'transparent',
            border: '1px solid rgba(120,120,120,0.9)'
          }}
        />
        <span>Sin información</span>
      </div>
    </div>
  )
}
