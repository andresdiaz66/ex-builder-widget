import { React } from 'jimu-core'
import type { OpcionSelect } from '../types'

const { useState } = React

export type TipoAyuda = 'info' | 'warning' | 'danger'

interface Props {
  etiqueta: string
  valor: string
  opciones: OpcionSelect[]
  onChange: (valor: string) => void
  deshabilitado?: boolean
  
  ayuda?: string
  tipoAyuda?: TipoAyuda
}


export const ControlSelect = ({
  etiqueta,
  valor,
  opciones,
  onChange,
  deshabilitado = false,
  ayuda,
  tipoAyuda = 'info'
}: Props) => {
  const [abierta, setAbierta] = useState(false)

  const id = `consumo-sel-${etiqueta.replace(/\s+/g, '-').toLowerCase()}`
  const idAyuda = `${id}-ayuda`

  return (
    <div className="consumo-control">

      <div className="consumo-label-fila">
        <label className="consumo-label" htmlFor={id}>{etiqueta}</label>

        {ayuda && (
          <button
            type="button"
            className={`consumo-ayuda-icono consumo-ayuda-icono--${tipoAyuda}`}
            aria-label={`Ayuda: ${etiqueta}`}
            aria-expanded={abierta}
            aria-controls={idAyuda}
            onClick={() => setAbierta(actual => !actual)}
            onBlur={() => setAbierta(false)}
          >
            {tipoAyuda === 'info' ? 'i' : '!'}
          </button>
        )}
      </div>

      <div className="consumo-control-campo">
        <select
          id={id}
          className="consumo-select"
          value={valor}
          disabled={deshabilitado}
          aria-describedby={ayuda ? idAyuda : undefined}
          onChange={e => onChange(e.target.value)}
        >
          {opciones.map(opcion => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.etiqueta}
            </option>
          ))}
        </select>

        {ayuda && (
          <div
            id={idAyuda}
            role="tooltip"
            className={
              `consumo-tooltip consumo-tooltip--${tipoAyuda}` +
              (abierta ? ' consumo-tooltip--abierto' : '')
            }
          >
            {ayuda}
          </div>
        )}
      </div>

    </div>
  )
}
