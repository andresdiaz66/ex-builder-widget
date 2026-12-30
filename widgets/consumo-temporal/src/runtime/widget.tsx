//****************************************************************************************
// @autor Ing. Andres Diaz Guzman
// company: Secretaria Distrital del Habitat
// Description: Widgwet que representa los consumos promedio de servicios publicos por manzana 
// input requirements: Geoservicios tipo Feature Layer
// last date: 30/12/2026
//****************************************************************************************
//
// Arquitectura (dependencias solo hacia abajo):
//   widget.tsx (vista + composición)
//     ├─ components/   componentes de presentación sin lógica de negocio
//     ├─ hooks/        casos de uso (orquestación + efectos)
//     ├─ state/        reducer de filtros (reglas de dependencia entre filtros)
//     ├─ services/     operaciones espaciales y fachada del mapa
//     ├─ data/         repositorios (acceso a los Feature Layers)
//     ├─ domain/       reglas puras
//     └─ config.ts / types.ts
//****************************************************************************************
import { React, type AllWidgetProps } from 'jimu-core'
import { JimuMapViewComponent, type JimuMapView } from 'jimu-arcgis'
import { CalciteButton, CalciteChip, CalciteIcon, CalciteLoader } from './components/calcite'
import { Legend } from './components/Legend'
import { ControlSelect, type TipoAyuda } from './components/ControlSelect'
import { PeriodoControl } from './components/PeriodoControl'
import { crearRepositorios } from './composition-root'
import {
  ETIQUETAS_CLASE,
  ETIQUETAS_SERVICIO,
  TODAS_LAS_UPL,
  TODOS_LOS_SECTORES
} from './config'
import { ConsumoRepository } from './data/consumo-repository'
import {
  obtenerClasesDisponibles,
  obtenerConfiguracion,
  obtenerUrlTabla
} from './domain/consumo-rules'
import { useConsumoMap } from './hooks/use-consumo-map'
import { usePeriodos } from './hooks/use-periodos'
import { useReproduccion } from './hooks/use-reproduccion'
import { useTerritorios } from './hooks/use-territorios'
import { MapRenderer } from './services/map-renderer'
import { estadoInicial, filtrosReducer } from './state/filtros-reducer'
import type { Clase, OpcionSelect, Servicio } from './types'
import './style.css'

const { useState, useEffect, useMemo, useReducer, useCallback } = React

const OPCIONES_SERVICIO: OpcionSelect[] = (
  Object.keys(ETIQUETAS_SERVICIO) as Servicio[]
).map(valor => ({ valor, etiqueta: ETIQUETAS_SERVICIO[valor] }))

const Widget = (props: AllWidgetProps<any>) => {

  // ---------------------------------------------------------
  // Estado e infraestructura
  // ---------------------------------------------------------

  const [jimuMapView, setJimuMapView] = useState<JimuMapView | null>(null)
  const [renderer, setRenderer] = useState<MapRenderer | null>(null)
  const [estado, dispatch] = useReducer(filtrosReducer, estadoInicial)
  const [colapsado, setColapsado] = useState(false)

  const repos = useMemo(() => crearRepositorios(), [])

  const vista = (jimuMapView?.view ?? null) as __esri.MapView | null

  // ---------------------------------------------------------
  // Territorios en cascada: UPL -> sectores de la UPL
  // ---------------------------------------------------------

  const {
    upls,
    errorUpls,
    sectores,
    errorSectores,
    cargandoSectores
  } = useTerritorios({
    uplRepo: repos.upl,
    sectorRepo: repos.sector,
    uplCodigo: estado.uplCodigo
  })

  const uplActiva = useMemo(
    () => upls.find(u => u.codigo === estado.uplCodigo) ?? null,
    [upls, estado.uplCodigo]
  )

  const sectorActivo = useMemo(
    () => sectores.find(s => s.codigo === estado.sectorCodigo) ?? null,
    [sectores, estado.sectorCodigo]
  )

  
  const territorio = sectorActivo ?? uplActiva

  // ---------------------------------------------------------
  // Consumos: tabla activa, periodos y mapa
  // ---------------------------------------------------------

  const urlTabla = obtenerUrlTabla(estado.servicio, estado.clase)

  const consumoRepo = useMemo(
    () => (urlTabla ? new ConsumoRepository(urlTabla) : null),
    [urlTabla]
  )

  const {
    periodos,
    cargando: cargandoPeriodos,
    error: errorPeriodos
  } = usePeriodos(consumoRepo)

  
  useEffect(() => {
    if (periodos.length > 0) {
      dispatch({ type: 'PERIODO_ESTABLECIDO', periodo: periodos[periodos.length - 1] })
    }
  }, [periodos])

  
  const periodoActivo = periodos.includes(estado.periodo) ? estado.periodo : ''

  const mapa = useConsumoMap({
    view: vista,
    renderer,
    manzanaRepo: repos.manzana,
    consumoRepo,
    territorio,
    periodo: periodoActivo,
    servicio: estado.servicio,
    clase: estado.clase
  })

  const cargando = cargandoPeriodos || mapa.cargando

  const mensaje = cargandoPeriodos
    ? 'Consultando periodos disponibles...'
    : errorPeriodos
      ? 'Error consultando los periodos.'
      : periodos.length === 0
        ? 'La tabla no devolvió periodos disponibles.'
        : mapa.mensaje

  // ---------------------------------------------------------
  // Efectos sobre el mapa
  // ---------------------------------------------------------

  useEffect(() => {
    if (!vista) return

    const nuevo = new MapRenderer(vista)
    setRenderer(nuevo)

    return () => {
      nuevo.destruir()
      setRenderer(null)
    }
  }, [vista])

  useEffect(() => {
    renderer?.dibujarLimiteUpl(uplActiva?.geometry ?? null)
  }, [renderer, uplActiva])

  useEffect(() => {
    renderer?.dibujarLimiteSector(sectorActivo?.geometry ?? null)
  }, [renderer, sectorActivo])

  
  useEffect(() => {
    if (renderer && territorio) {
      void renderer.irA(territorio.geometry)
    }
  }, [renderer, territorio])

  // ---------------------------------------------------------
  // Reproducción temporal
  // ---------------------------------------------------------

  const avanzarPeriodo = useCallback(
    (periodo: string) => dispatch({ type: 'PERIODO_ESTABLECIDO', periodo }),
    []
  )
  const pausar = useCallback(() => dispatch({ type: 'REPRODUCCION_PAUSADA' }), [])

  useReproduccion({
    reproduciendo: estado.reproduciendo,
    periodos,
    periodo: periodoActivo,
    cargando,
    onAvanzar: avanzarPeriodo,
    onFin: pausar
  })

  const alternarReproduccion = () => {
    if (estado.reproduciendo) {
      pausar()
      return
    }
    if (periodoActivo === periodos[periodos.length - 1]) {
      dispatch({ type: 'PERIODO_ESTABLECIDO', periodo: periodos[0] })
    }
    dispatch({ type: 'REPRODUCCION_INICIADA' })
  }

  // ---------------------------------------------------------
  // Opciones de los selects
  // ---------------------------------------------------------

  const opcionesUpl: OpcionSelect[] = [
    { valor: TODAS_LAS_UPL, etiqueta: 'Todas las UPL' },
    ...upls.map(u => ({ valor: u.codigo, etiqueta: u.nombre }))
  ]

  const opcionesSector: OpcionSelect[] = [
    { valor: TODOS_LOS_SECTORES, etiqueta: 'Todos los sectores de la UPL' },
    ...sectores.map(s => ({
      valor: s.codigo,
      etiqueta: s.nombre === s.codigo ? s.codigo : `${s.codigo} – ${s.nombre}`
    }))
  ]

  const opcionesClase: OpcionSelect[] = obtenerClasesDisponibles(estado.servicio).map(
    valor => ({ valor, etiqueta: ETIQUETAS_CLASE[valor] })
  )

  const sinUplSeleccionada = estado.uplCodigo === TODAS_LAS_UPL

  const ayudaSector: { texto: string, tipo: TipoAyuda } | null = sinUplSeleccionada
    ? { texto: 'Seleccione una UPL para habilitar los sectores catastrales.', tipo: 'info' }
    : cargandoSectores
      ? { texto: 'Cargando sectores catastrales...', tipo: 'info' }
      : errorSectores
        ? { texto: 'No fue posible cargar los sectores catastrales.', tipo: 'danger' }
        : sectores.length === 0
          ? { texto: 'No se encontraron sectores catastrales para la UPL.', tipo: 'warning' }
          : null

  // ---------------------------------------------------------
  // Render
  // ---------------------------------------------------------

  return (
    <div className="consumo-widget">

      {props.useMapWidgetIds && props.useMapWidgetIds.length === 1 && (
        <JimuMapViewComponent
          useMapWidgetId={props.useMapWidgetIds[0]}
          onActiveViewChange={setJimuMapView}
        />
      )}

      <section className={`consumo-panel${colapsado ? ' consumo-panel--colapsado' : ''}`}>

        <header className="consumo-header">
          <div className="consumo-header-titulo">
            <CalciteIcon icon="graph-bar" scale="s" />
            <h3>Consumo promedio por manzana</h3>
          </div>

          <CalciteButton
            appearance="transparent"
            kind="inverse"
            scale="s"
            iconStart={colapsado ? 'chevron-down' : 'chevron-up'}
            label={colapsado ? 'Expandir panel' : 'Contraer panel'}
            onClick={() => setColapsado(valor => !valor)}
          />
        </header>

        {!colapsado && (
          <div className="consumo-body">

            <div className="consumo-seccion">
              <span className="consumo-seccion-titulo">Ámbito territorial</span>

              <ControlSelect
                etiqueta="Unidad de Planeamiento Local"
                valor={estado.uplCodigo}
                opciones={opcionesUpl}
                onChange={codigo => dispatch({ type: 'UPL_SELECCIONADA', codigo })}
                ayuda={
                  errorUpls
                    ? 'No fue posible cargar las UPL; se mantiene la consulta sobre todas las UPL.'
                    : undefined
                }
                tipoAyuda="danger"
              />

              <ControlSelect
                etiqueta="Sector catastral"
                valor={estado.sectorCodigo}
                opciones={opcionesSector}
                onChange={codigo => dispatch({ type: 'SECTOR_SELECCIONADO', codigo })}
                deshabilitado={sinUplSeleccionada || cargandoSectores || sectores.length === 0}
                ayuda={ayudaSector?.texto}
                tipoAyuda={ayudaSector?.tipo}
              />
            </div>

            <div className="consumo-seccion">
              <span className="consumo-seccion-titulo">Servicio</span>

              <ControlSelect
                etiqueta="Servicio público"
                valor={estado.servicio}
                opciones={OPCIONES_SERVICIO}
                onChange={valor =>
                  dispatch({ type: 'SERVICIO_SELECCIONADO', servicio: valor as Servicio })
                }
              />

              <ControlSelect
                etiqueta="Clase de servicio"
                valor={estado.clase}
                opciones={opcionesClase}
                onChange={valor =>
                  dispatch({ type: 'CLASE_SELECCIONADA', clase: valor as Clase })
                }
              />
            </div>

            <div className="consumo-seccion">
              <span className="consumo-seccion-titulo">Línea de tiempo</span>

              <PeriodoControl
                periodos={periodos}
                periodo={periodoActivo}
                cargando={cargando}
                reproduciendo={estado.reproduciendo}
                onSeleccionar={periodo =>
                  dispatch({ type: 'PERIODO_SELECCIONADO', periodo })
                }
                onAlternarReproduccion={alternarReproduccion}
                onInicio={() =>
                  dispatch({ type: 'PERIODO_SELECCIONADO', periodo: periodos[0] })
                }
                onUltimo={() =>
                  dispatch({
                    type: 'PERIODO_SELECCIONADO',
                    periodo: periodos[periodos.length - 1]
                  })
                }
              />
            </div>

            <div className="consumo-seccion">
              <Legend configuracion={obtenerConfiguracion(estado.servicio, estado.clase)} />
            </div>

          </div>
        )}

        <footer className="consumo-footer">
          <div className="consumo-status" role="status">
            {cargando && <CalciteLoader inline scale="s" label="Cargando" />}
            <span>{cargando ? 'Cargando...' : mensaje}</span>
          </div>

          <CalciteChip scale="s" label="Manzanas consultadas">
            {`Manzanas: ${mapa.totalManzanas}`}
          </CalciteChip>
        </footer>

      </section>
    </div>
  )
}

export default Widget
