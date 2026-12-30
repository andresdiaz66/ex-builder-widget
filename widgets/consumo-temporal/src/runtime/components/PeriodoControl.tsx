import { React } from 'jimu-core'
import { formatPeriod } from '../domain/consumo-rules'
import { CalciteButton, CalciteSlider } from './calcite'

const { useState } = React

interface Props {
  periodos: string[]
  periodo: string
  cargando: boolean
  reproduciendo: boolean
  onSeleccionar: (periodo: string) => void
  onAlternarReproduccion: () => void
  onInicio: () => void
  onUltimo: () => void
}

const valorDelEvento = (e: { target: unknown }): number =>
  Number((e.target as { value: number | number[] }).value)

export const PeriodoControl = ({
  periodos,
  periodo,
  cargando,
  reproduciendo,
  onSeleccionar,
  onAlternarReproduccion,
  onInicio,
  onUltimo
}: Props) => {
  const [candidato, setCandidato] = useState<string | null>(null)

  const sinPeriodos = periodos.length === 0
  const mostrado = candidato ?? periodo

  return (
    <>
      <div className="consumo-control">
        <div className="consumo-periodo-cabecera">
          <span className="consumo-label">Periodo</span>
          <strong className="consumo-periodo-valor">
            {mostrado ? formatPeriod(mostrado) : 'Sin periodo'}
          </strong>
        </div>

        <CalciteSlider
          label="Periodo"
          min={0}
          max={Math.max(1, periodos.length - 1)}
          step={1}
          snap
          value={Math.max(0, periodos.indexOf(periodo))}
          disabled={periodos.length < 2 || cargando}
          onCalciteSliderInput={e => {
            const periodoCandidato = periodos[valorDelEvento(e)]
            if (periodoCandidato) setCandidato(periodoCandidato)
          }}
          onCalciteSliderChange={e => {
            setCandidato(null)
            const periodoElegido = periodos[valorDelEvento(e)]
            if (periodoElegido && periodoElegido !== periodo) {
              onSeleccionar(periodoElegido)
            }
          }}
        />

        <div className="consumo-periodos">
          <span>{sinPeriodos ? '' : formatPeriod(periodos[0])}</span>
          <span>{sinPeriodos ? '' : formatPeriod(periodos[periodos.length - 1])}</span>
        </div>
      </div>

      <div className="consumo-buttons">
        <CalciteButton
          kind="brand"
          appearance="solid"
          iconStart={reproduciendo ? 'pause' : 'play'}
          disabled={sinPeriodos}
          onClick={onAlternarReproduccion}
        >
          {reproduciendo ? 'Pausar' : 'Reproducir'}
        </CalciteButton>

        <CalciteButton
          kind="brand"
          appearance="outline"
          iconStart="chevrons-left"
          label="Ir al primer periodo"
          disabled={sinPeriodos}
          onClick={onInicio}
        />

        <CalciteButton
          kind="brand"
          appearance="outline"
          iconStart="chevrons-right"
          label="Ir al último periodo"
          disabled={sinPeriodos}
          onClick={onUltimo}
        />
      </div>
    </>
  )
}
