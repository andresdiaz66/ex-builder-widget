//****************************************************************************************
// @autor Ing. Andres Diaz Guzman
// company: Secretaria Distrital del Habitat
// Description: Widgwet que representa los consumos promedio de servicios publicos por manzana 
// input requirements: Geoservicios tipo Feature Layer
// last date: 18/11/206
//****************************************************************************************
import { React, type AllWidgetProps } from 'jimu-core'
import {
  JimuMapViewComponent,
  type JimuMapView
} from 'jimu-arcgis'
import esriId from 'esri/identity/IdentityManager'
import FeatureLayer from 'esri/layers/FeatureLayer'
import GraphicsLayer from 'esri/layers/GraphicsLayer'
import Graphic from 'esri/Graphic'
import * as geometryEngine from 'esri/geometry/geometryEngine'
import * as projection from 'esri/geometry/projection'
import './style.css'

const { useState, useEffect, useRef, useCallback } = React

type Servicio = 'energia' | 'gas' | 'acueducto'
type Clase = 'residencial' | 'comercial' | 'industrial' | 'oficial' | 'especial'

const SERVICE_URL =
  'https://serversig.habitatbogota.gov.co/arcgis/rest/services/SDHT_Direccion_Servicios_Publicos/SDHT_DSP_ConsumoPromedio_ServiciosPublicos/FeatureServer'
const UPL_URL =
  'https://serversig.habitatbogota.gov.co/arcgis/rest/services/BDGC_SDHT/IDECA_Entidad_Territorial/FeatureServer/1'


const TABLES: Record<Servicio, Partial<Record<Clase, string>>> = {
  acueducto: {
    residencial: `${SERVICE_URL}/2`,
    comercial: `${SERVICE_URL}/1`,
    especial: `${SERVICE_URL}/7`,
    industrial: `${SERVICE_URL}/8`,
    oficial: `${SERVICE_URL}/9`
  },
  gas: {
    residencial: `${SERVICE_URL}/6`,
    comercial: `${SERVICE_URL}/5`,
    industrial: `${SERVICE_URL}/12`
  },
  energia: {
    residencial: `${SERVICE_URL}/4`,
    comercial: `${SERVICE_URL}/3`,
    industrial: `${SERVICE_URL}/10`,
    oficial: `${SERVICE_URL}/11`
  }
}


const ORDEN_CLASES: Clase[] = [
  'residencial',
  'comercial',
  'industrial',
  'oficial',
  'especial'
]

const ETIQUETAS_CLASE: Record<Clase, string> = {
  residencial: 'Residencial',
  comercial: 'Comercial',
  industrial: 'Industrial',
  oficial: 'Oficial',
  especial: 'Especial'
}

const obtenerClasesDisponibles = (servicio: Servicio): Clase[] => {
  return ORDEN_CLASES.filter(c => TABLES[servicio][c] !== undefined)
}

const obtenerUrlTabla = (servicio: Servicio, clase: Clase): string | undefined => {
  return TABLES[servicio][clase]
}

const MANZANAS_URL = `${SERVICE_URL}/0`

const COLORES_RANGOS = [
  [255, 255, 204, 210], // Amarillo claro
  [161, 218, 180, 210], // Verde claro
  [65, 182, 196, 210],  // Turquesa
  [44, 127, 184, 220],  // Azul
  [37, 52, 148, 120]    // Azul oscuro
]

const NEUTRAL_COLOR = [210, 210, 210, 100]

interface ConfiguracionSimbologia {
  unidad: string
  limites: number[]
}

type SimbologiaServicio =
  { comercial: ConfiguracionSimbologia } &
  Partial<Record<Clase, ConfiguracionSimbologia>>


const SIMBOLOGIA: Record<Servicio, SimbologiaServicio> = {
  acueducto: {
    residencial: {unidad: 'm³',limites: [18, 26, 45, 109]},
    comercial: {unidad: 'm³',limites: [170, 710, 1700, 2900]},
    industrial: {unidad: 'm³', limites: [245,875,2000,6800] },
    oficial: { unidad: 'm³', limites: [165,515,1085,2305] },
	especial: { unidad: 'm³', limites: [150,300,900,3000] }
  },
  energia: {
    residencial: {unidad: 'kWh',limites: [140, 240, 750, 4000]},
    comercial: {unidad: 'kWh',limites: [2000, 5000, 10000, 20000]},
    industrial: { unidad: 'kWh', limites: [160,754,4050,13000] },
    oficial: { unidad: 'kWh', limites: [115,300,450,930] }    
  },
  gas: {
    residencial: {unidad: 'm³',limites: [10, 20, 50, 150]},
    comercial: {unidad: 'm³',limites: [500, 2500, 7000, 15000]},
    industrial: { unidad: 'm³', limites: [6000,15000,30000,50000] }
  }
}

const obtenerConfiguracion = (
  servicio: Servicio,
  clase: Clase
): ConfiguracionSimbologia => {
  const configuracion = SIMBOLOGIA[servicio][clase]

  if (configuracion) return configuracion


  return SIMBOLOGIA[servicio].comercial
}

const obtenerIndiceRango = (
  consumo: number,
  limites: number[]
): number => {

  if (!Number.isFinite(consumo) || consumo < 0) {
    return -1
  }

  const indice = limites.findIndex(limite => consumo <= limite)

  return indice === -1 ? 4 : indice
}

const obtenerEtiquetaRango = (
  limites: number[],
  indice: number
): string => {

  const anterior = indice === 0 ? 0 : limites[indice - 1]
  const actual = limites[indice]

  if (indice === 0) {
    return `0 – ${actual}`
  }

  if (indice === 4) {
    return `> ${anterior}`
  }

  return `> ${anterior} – ${actual}`
}

const BATCH_SIZE = 200
const MAX_VISIBLE_FEATURES = 6000

interface ManzanaCache {
  codman: string
  geometry: __esri.Geometry
}

interface Consumo {
  consumo_promedio: number
  consumo_minimo: number
  consumo_maximo: number
  cantidad_cuentas: number
}
interface UPL {
  codigo: string
  nombre: string
  geometry: __esri.Geometry
}


const Widget = (props: AllWidgetProps<any>) => {

  const [jimuMapView, setJimuMapView] =
    useState<JimuMapView | null>(null)

  const [upls, setUpls] = useState<UPL[]>([])
  const [uplSeleccionada, setUplSeleccionada] = useState('TODAS')

  const [servicio, setServicio] =
    useState<Servicio>('energia')

  const [clase, setClase] =
    useState<Clase>('residencial')

  const [periodos, setPeriodos] =
    useState<string[]>([])

  const [periodo, setPeriodo] =
    useState<string>('')

  const [reproduciendo, setReproduciendo] =
    useState(false)

  const [cargando, setCargando] =
    useState(false)

  const [mensaje, setMensaje] =
    useState('Seleccione un servicio y un periodo.')

  const [totalManzanas, setTotalManzanas] =
    useState(0)

  const graphicsLayerRef = useRef<__esri.GraphicsLayer | null>(null)
  const uplBoundaryLayerRef = useRef<__esri.GraphicsLayer | null>(null)
  const manzanaLayerRef = useRef<__esri.FeatureLayer | null>(null)

  const tablaLayerRef = useRef<__esri.FeatureLayer | null>(null)

  const geometryCache = useRef<Map<number, ManzanaCache>>(new Map())

  const requestId = useRef(0)

  const activeTableUrl = obtenerUrlTabla(servicio, clase)

  const clasesDisponibles = obtenerClasesDisponibles(servicio)

  const configuracionActual = obtenerConfiguracion(servicio, clase)


  const handleServicioChange = (nuevoServicio: Servicio) => {
    setReproduciendo(false)
    setServicio(nuevoServicio)

    if (!obtenerClasesDisponibles(nuevoServicio).includes(clase)) {
      setClase('residencial')
    }
  }

  // ---------------------------------------------------------
  // Obtener la instancia del mapa
  // ---------------------------------------------------------

  const onActiveViewChange = (jmv: JimuMapView) => {
    setJimuMapView(jmv)
  }

  // ---------------------------------------------------------
  // Obtener las UPL
  // ---------------------------------------------------------

  useEffect(() => {
    let cancelado = false

    const cargarUPL = async () => {
      try {
        const uplLayer = new FeatureLayer({
          url: UPL_URL,
          outFields: ['codigo_upl', 'nombre']
        })

        await uplLayer.load()

        const query = uplLayer.createQuery()
        query.where = '1=1'
        query.outFields = ['codigo_upl', 'nombre']
        query.returnGeometry = true
        query.orderByFields = ['nombre ASC']

        const resultado = await uplLayer.queryFeatures(query)

        if (cancelado) return

        const opciones: UPL[] = resultado.features
          .filter(feature => {
            const codigo = feature.attributes.codigo_upl
            const nombre = feature.attributes.nombre
            const geometria = feature.geometry

            return codigo != null && nombre != null && geometria != null
          })
          .map(feature => ({
            codigo: String(feature.attributes.codigo_upl).trim(),
            nombre: String(feature.attributes.nombre).trim(),
            geometry: feature.geometry
          }))

        setUpls(opciones)

      } catch (error) {
        console.error('[Consumo] Error cargando UPL:', error)
      }
    }

    cargarUPL()

    return () => {
      cancelado = true
    }
  }, [])

  // ---------------------------------------------------------
  // Inicializar capas de consulta
  // ---------------------------------------------------------

  useEffect(() => {

    if (!activeTableUrl) {
      setMensaje('La combinación de servicio y clase no tiene tabla asociada.')
      return
    }

    const manzanas = new FeatureLayer({
      url: MANZANAS_URL,
      outFields: ['mancodigo']
    })

    const tabla = new FeatureLayer({
      url: activeTableUrl,
      outFields: [
        'codman',
        'periodo',
        'consumo_promedio',
        'consumo_minimo',
        'consumo_maximo',
        'cantidad_cuentas'
      ]
    })

    manzanaLayerRef.current = manzanas
    tablaLayerRef.current = tabla

    let cancelled = false

    const loadPeriods = async () => {
      try {
        setCargando(true)
        setMensaje('Validando acceso al servicio...')

        await esriId.getCredential(SERVICE_URL)

        setMensaje('Consultando periodos disponibles...')

        await tabla.load()

        if (cancelled) return

        const query = tabla.createQuery()
        query.where = 'periodo IS NOT NULL'
        query.outFields = ['periodo']
        query.returnGeometry = false
        query.returnDistinctValues = true
        query.orderByFields = ['periodo ASC']

        const result = await tabla.queryFeatures(query)

        if (cancelled) return

        const values = Array.from(
          new Set(
            result.features
              .map(f => String(f.attributes.periodo))
              .filter(p => /^\d{6}$/.test(p))
          )
        ).sort()

        setPeriodos(values)

        if (values.length > 0) {
          setPeriodo(values[values.length - 1])
          setMensaje(`${values.length} periodos disponibles.`)
        } else {
          setPeriodo('')
          setMensaje('La tabla no devolvió periodos disponibles.')
        }

      } catch (error) {
        console.error(error)
        setMensaje('Error consultando los periodos.')
      } finally {
        if (!cancelled) setCargando(false)
      }
    }

    loadPeriods()

    return () => {
      cancelled = true
    }

  }, [activeTableUrl])

  // ---------------------------------------------------------
  // Inicializar capas gráficas en el mapa
  // ---------------------------------------------------------

  useEffect(() => {

    if (!jimuMapView) return

    const view = jimuMapView.view

    const graphicsLayer = new GraphicsLayer({
      title: 'Consumo promedio por manzana',
      listMode: 'show'
    })

    const uplBoundaryLayer = new GraphicsLayer({
      title: 'Límite UPL seleccionada',
      listMode: 'hide'
    })

    graphicsLayerRef.current = graphicsLayer
    uplBoundaryLayerRef.current = uplBoundaryLayer

    view.map.add(graphicsLayer)
    view.map.add(uplBoundaryLayer)

    return () => {

      view.map.remove(uplBoundaryLayer)
      view.map.remove(graphicsLayer)

      graphicsLayerRef.current = null
      uplBoundaryLayerRef.current = null

    }

  }, [jimuMapView])

  // ---------------------------------------------------------
  // Dibujar límite de la UPL seleccionada
  // ---------------------------------------------------------

  useEffect(() => {

    const layer = uplBoundaryLayerRef.current

    if (!layer) return

    layer.removeAll()

    if (uplSeleccionada === 'TODAS') return

    const upl = upls.find(
      item => item.codigo === uplSeleccionada
    )

    if (!upl || !upl.geometry) return

    const graphic = new Graphic({

      geometry: upl.geometry,

      symbol: {
        type: 'simple-fill',
        color: [0, 0, 0, 0],
        outline: {
          type: 'simple-line',
          color: [255, 128, 0, 255],
          width: 2.5,
          style: 'solid'
        }
      } as __esri.SimpleFillSymbolProperties,

      attributes: {
        codigo_upl: upl.codigo,
        nombre_upl: upl.nombre
      }

    })

    layer.add(graphic)

  }, [uplSeleccionada, upls, jimuMapView])

  // ---------------------------------------------------------
  // Obtener geometrías de las manzanas visibles
  // ---------------------------------------------------------

  const getVisibleManzanas = async (
    layer: __esri.FeatureLayer,
    view: __esri.MapView,
    selectedUpl: string,
    uplOptions: UPL[]
  ): Promise<Array<{ oid: number, codman: string, geometry: __esri.Geometry }>> => {

    await layer.load()

    await projection.load()

    let geometriaConsulta: __esri.Geometry | null = null

    if (selectedUpl !== 'TODAS') {
      const upl = uplOptions.find(item => item.codigo === selectedUpl)

      if (!upl) {
        throw new Error('No se encontró la geometría de la UPL seleccionada.')
      }

      const extentEnUPL = projection.project(
        view.extent,
        upl.geometry.spatialReference
      ) as __esri.Geometry | null

      if (!extentEnUPL) {
        throw new Error('No fue posible proyectar la extensión del mapa al sistema de coordenadas de la UPL.')
      }

      const interseccion = geometryEngine.intersect(
        upl.geometry,
        extentEnUPL
      ) as __esri.Geometry | null

      if (!interseccion) {
        console.info('[Consumo] La extensión visible no intersecta la UPL.')
        return []
      }

      geometriaConsulta = projection.project(
        interseccion,
        layer.spatialReference
      ) as __esri.Geometry | null
    } else {
      geometriaConsulta = projection.project(
        view.extent,
        layer.spatialReference
      ) as __esri.Geometry | null
    }

    if (!geometriaConsulta) {
      throw new Error('No fue posible preparar la geometría espacial de consulta.')
    }

    const query = layer.createQuery()
    query.where = '1=1'
    query.geometry = geometriaConsulta
    query.spatialRelationship = 'intersects'
    query.returnGeometry = false

    const objectIds = await layer.queryObjectIds(query)

    if (!objectIds || objectIds.length === 0) {
      console.warn('[Consumo] No hay manzanas en el área visible.')
      return []
    }

    if (objectIds.length > MAX_VISIBLE_FEATURES) {
      throw new Error(
        `Hay ${objectIds.length} manzanas en el área visible. Acérquese en el mapa para consultar un área menor.`
      )
    }

    const missingIds = objectIds.filter(
      oid => !geometryCache.current.has(Number(oid))
    )

    for (let i = 0; i < missingIds.length; i += BATCH_SIZE) {

      const batch = missingIds.slice(i, i + BATCH_SIZE)

      const geometryQuery = layer.createQuery()
      geometryQuery.objectIds = batch
      geometryQuery.outFields = [layer.objectIdField, 'mancodigo']
      geometryQuery.returnGeometry = true
      geometryQuery.outSpatialReference = view.spatialReference

      const result = await layer.queryFeatures(geometryQuery)

      result.features.forEach(feature => {

        const oid = Number(
          feature.attributes[layer.objectIdField]
        )

        const codman = String(
          feature.attributes.mancodigo ?? ''
        )

        if (!Number.isFinite(oid) || !codman || !feature.geometry) {
          console.warn('[Consumo] Geometría descartada:', {
            oid,
            codman,
            hasGeometry: !!feature.geometry
          })
          return
        }

        geometryCache.current.set(oid, {
          codman,
          geometry: feature.geometry
        })
      })
    }

    const result = objectIds
      .map(oid => {
        const item = geometryCache.current.get(Number(oid))

        if (!item) return null

        return {
          oid: Number(oid),
          codman: item.codman,
          geometry: item.geometry
        }
      })
      .filter(Boolean) as Array<{
        oid: number
        codman: string
        geometry: __esri.Geometry
      }>

    return result
  }

  // ---------------------------------------------------------
  // Consultar consumo para las manzanas visibles
  // ---------------------------------------------------------

  const getConsumos = async (
    layer: __esri.FeatureLayer,
    codigos: string[],
    selectedPeriod: string
  ): Promise<Map<string, Consumo>> => {

    const consumoMap = new Map<string, Consumo>()
    const uniqueCodes = Array.from(new Set(codigos))

    if (uniqueCodes.length === 0) {
      console.warn('[Consumo] No hay códigos para consultar.')
      return consumoMap
    }

    for (let i = 0; i < uniqueCodes.length; i += BATCH_SIZE) {

      const batch = uniqueCodes.slice(i, i + BATCH_SIZE)

      const inValues = batch
        .map(code => `'${code.replace(/'/g, "''")}'`)
        .join(',')

      const query = layer.createQuery()

      query.where =
        `periodo = '${selectedPeriod}' AND codman IN (${inValues})`

      query.outFields = [
        'codman',
        'periodo',
        'consumo_promedio',
        'consumo_minimo',
        'consumo_maximo',
        'cantidad_cuentas'
      ]

      query.returnGeometry = false

      const result = await layer.queryFeatures(query)

      result.features.forEach(feature => {

        const attributes = feature.attributes
        const codman = String(attributes.codman)

        if (consumoMap.has(codman)) return

        consumoMap.set(codman, {
          consumo_promedio: Number(attributes.consumo_promedio),
          consumo_minimo: Number(attributes.consumo_minimo),
          consumo_maximo: Number(attributes.consumo_maximo),
          cantidad_cuentas: Number(attributes.cantidad_cuentas)
        })
      })
    }

    return consumoMap
  }

  // ---------------------------------------------------------
  // Construir Graphics y dibujar en el mapa
  // ---------------------------------------------------------

  const drawGraphics = (
    manzanas: Array<{
      oid: number
      codman: string
      geometry: __esri.Geometry
    }>,
    consumos: Map<string, Consumo>
  ) => {

    const graphicsLayer = graphicsLayerRef.current

    if (!graphicsLayer) return

    const configuracion = obtenerConfiguracion(servicio, clase)

    const unidad = configuracion.unidad
    const limites = configuracion.limites

    const graphics: __esri.Graphic[] = []

    manzanas.forEach(manzana => {

      const consumo = consumos.get(manzana.codman)

      let color = [0, 0, 0, 0]
      let tieneInformacion = false

      if (
        consumo &&
        Number.isFinite(consumo.consumo_promedio)
      ) {

        const indice = obtenerIndiceRango(
          consumo.consumo_promedio,
          limites
        )

        if (indice >= 0) {
          color = COLORES_RANGOS[indice]
          tieneInformacion = true
        }
      }

      const graphic = new Graphic({

        geometry: manzana.geometry,

        attributes: {
          codman: manzana.codman,
          periodo,
          servicio,
          clase,
          unidad,

          consumo_promedio:
            consumo?.consumo_promedio ?? null,

          consumo_minimo:
            consumo?.consumo_minimo ?? null,

          consumo_maximo:
            consumo?.consumo_maximo ?? null,

          cantidad_cuentas:
            consumo?.cantidad_cuentas ?? null
        },

        symbol: {
          type: 'simple-fill',

          color: tieneInformacion
            ? color
            : [0, 0, 0, 0],

          outline: {
            color: tieneInformacion
              ? [100, 100, 100, 120]
              : [120, 120, 120, 220],

            width: tieneInformacion ? 0.35 : 0.7
          }

        } as any,

        popupTemplate: {

          title: 'Manzana {codman}',

          content: [
            {
              type: 'fields',
              fieldInfos: [
                {
                  fieldName: 'periodo',
                  label: 'Periodo'
                },
                {
                  fieldName: 'servicio',
                  label: 'Servicio'
                },
                {
                  fieldName: 'clase',
                  label: 'Clase de servicio'
                },
                {
                  fieldName: 'consumo_promedio',
                  label: `Consumo promedio (${unidad})`,
                  format: {
                    digitSeparator: true,
                    places: 2
                  }
                },
                {
                  fieldName: 'consumo_minimo',
                  label: `Consumo mínimo (${unidad})`,
                  format: {
                    digitSeparator: true,
                    places: 2
                  }
                },
                {
                  fieldName: 'consumo_maximo',
                  label: `Consumo máximo (${unidad})`,
                  format: {
                    digitSeparator: true,
                    places: 2
                  }
                },
                {
                  fieldName: 'cantidad_cuentas',
                  label: 'Cantidad de cuentas',
                  format: {
                    digitSeparator: true,
                    places: 0
                  }
                }
              ]
            }
          ]
        }
      })

      graphics.push(graphic)
    })

    graphicsLayer.removeAll()
    graphicsLayer.addMany(graphics)

    setTotalManzanas(manzanas.length)

    setMensaje(
      `Periodo ${periodo}: ${manzanas.length} manzanas consultadas, ` +
      `${consumos.size} con consumo y ` +
      `${manzanas.length - consumos.size} sin información.`
    )
  }

  // ---------------------------------------------------------
  // Actualizar visualización
  // ---------------------------------------------------------

  const refreshMap = useCallback(async () => {

    if (!jimuMapView || !periodo) return

    if (!manzanaLayerRef.current || !tablaLayerRef.current) {
      setMensaje('Las capas de consulta todavía no están inicializadas.')
      return
    }

    if (!graphicsLayerRef.current) {
      setMensaje('La capa gráfica todavía no está inicializada.')
      return
    }

    const currentRequest = ++requestId.current

    try {

      setCargando(true)
      setMensaje('Validando autenticación...')

      await esriId.getCredential(SERVICE_URL)

      if (currentRequest !== requestId.current) return

      const view = jimuMapView.view as __esri.MapView

      setMensaje('Consultando manzanas visibles...')

      const manzanas = await getVisibleManzanas(
        manzanaLayerRef.current,
        view,
        uplSeleccionada,
        upls
      )

      if (currentRequest !== requestId.current) return

      if (manzanas.length === 0) {
        graphicsLayerRef.current.removeAll()
        setTotalManzanas(0)
        setMensaje('No se encontraron manzanas en el área visible.')
        return
      }

      const codigos = manzanas.map(m => m.codman)

      setMensaje('Consultando información de consumo...')

      const consumos = await getConsumos(
        tablaLayerRef.current,
        codigos,
        periodo
      )

      if (currentRequest !== requestId.current) return
      drawGraphics(manzanas, consumos)

    } catch (error) {

      console.error('[Consumo] Error actualizando el mapa:', error)

      if (currentRequest === requestId.current) {
        setMensaje(
          error instanceof Error
            ? error.message
            : 'Error de autenticación o consulta.'
        )
      }

    } finally {

      if (currentRequest === requestId.current) {
        setCargando(false)
      }
    }

  }, [jimuMapView, periodo, servicio, clase, uplSeleccionada, upls])


  // ---------------------------------------------------------
  // Actualizar al cambiar periodo, servicio o clase
  // ---------------------------------------------------------

  useEffect(() => {

    if (!periodo || !jimuMapView) return

    void refreshMap()

  }, [refreshMap, periodo, jimuMapView])

  // ---------------------------------------------------------
  // Reproducción temporal
  // ---------------------------------------------------------

  useEffect(() => {

    if (
      !reproduciendo ||
      periodos.length === 0 ||
      cargando
    ) {
      return
    }

    const timer = window.setTimeout(() => {

      setPeriodo(current => {

        const index = periodos.indexOf(current)

        if (index < 0 || index >= periodos.length - 1) {
          setReproduciendo(false)
          return periodos[periodos.length - 1]
        }

        return periodos[index + 1]
      })

    }, 3500)

    return () => window.clearTimeout(timer)

  }, [reproduciendo, periodos, cargando])

  // ---------------------------------------------------------
  // Formato del periodo YYYYMM
  // ---------------------------------------------------------

  const formatPeriod = (value: string) => {

    if (!/^\d{6}$/.test(value)) return value

    const year = value.substring(0, 4)
    const month = Number(value.substring(4, 6))

    const months = [
      'Enero', 'Febrero', 'Marzo', 'Abril',
      'Mayo', 'Junio', 'Julio', 'Agosto',
      'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ]

    return `${months[month - 1] ?? value} ${year}`
  }

  // ---------------------------------------------------------
  // Cambiar UPL, acercar el mapa y actualizar la información
  // ---------------------------------------------------------

  const handleUplChange = async (codigo: string) => {

    setReproduciendo(false)

    if (codigo !== 'TODAS' && jimuMapView) {

      const upl = upls.find(
        item => item.codigo === codigo
      )

      if (upl?.geometry?.extent) {

        try {

          await projection.load()

          const view = jimuMapView.view as __esri.MapView

          const extentMapa = projection.project(
            upl.geometry.extent,
            view.spatialReference
          ) as __esri.Extent | null

          if (extentMapa) {
            await view.goTo(
              extentMapa.expand(1.20),
              { duration: 800 }
            )
          }

        } catch (error) {

          console.error(
            '[Consumo][UPL] Error al acercar el mapa:',
            error
          )

        }
      }
    }

    setUplSeleccionada(codigo)
  }

  // ---------------------------------------------------------
  // Render del widget
  // ---------------------------------------------------------

  return (
    <div className="consumo-widget">

      {props.useMapWidgetIds &&
       props.useMapWidgetIds.length === 1 && (

        <JimuMapViewComponent
          useMapWidgetId={props.useMapWidgetIds[0]}
          onActiveViewChange={onActiveViewChange}
        />
      )}

      <div className="consumo-panel">

        <h3>Consumo promedio por manzana</h3>

        <div className="consumo-control">

          <label>Unidad de Planeamiento Local</label>

          <select
            value={uplSeleccionada}
            onChange={e => {
              void handleUplChange(e.target.value)
            }}
          >
            <option value="TODAS">Todas las UPL</option>

            {upls.map(upl => (
              <option key={upl.codigo} value={upl.codigo}>
                {upl.nombre}
              </option>
            ))}
          </select>

          {upls.length === 0 && (
            <small>No fue posible cargar las UPL; se mantiene la consulta sobre todas las UPL.</small>
          )}

        </div>

        <div className="consumo-control">

          <label>Servicio público</label>

          <select
            value={servicio}
            onChange={e => {
              handleServicioChange(e.target.value as Servicio)
            }}
          >
            <option value="energia">Energía eléctrica</option>
            <option value="gas">Gas natural</option>
            <option value="acueducto">Acueducto</option>
          </select>

        </div>

        <div className="consumo-control">

          <label>Clase de servicio</label>

          <select
            value={clase}
            onChange={e => {
              setReproduciendo(false)
              setClase(e.target.value as Clase)
            }}
          >
            {clasesDisponibles.map(c => (
              <option key={c} value={c}>
                {ETIQUETAS_CLASE[c]}
              </option>
            ))}
          </select>

        </div>

        <div className="consumo-control">

          <label>Periodo seleccionado</label>

          <strong>
            {periodo ? formatPeriod(periodo) : 'Sin periodo'}
          </strong>

          <input
            type="range"
            min="0"
            max={Math.max(0, periodos.length - 1)}
            step="1"
            value={Math.max(0, periodos.indexOf(periodo))}
            disabled={periodos.length === 0 || cargando}
            onChange={e => {
              setReproduciendo(false)
              setPeriodo(periodos[Number(e.target.value)])
            }}
          />

          <div className="consumo-periodos">
            <span>
              {periodos.length > 0
                ? formatPeriod(periodos[0])
                : ''}
            </span>

            <span>
              {periodos.length > 0
                ? formatPeriod(periodos[periodos.length - 1])
                : ''}
            </span>
          </div>

        </div>

        <div className="consumo-buttons">

          <button
            disabled={periodos.length === 0}
            onClick={() => {
              if (reproduciendo) {
                setReproduciendo(false)
              } else {
                if (periodo === periodos[periodos.length - 1]) {
                  setPeriodo(periodos[0])
                }
                setReproduciendo(true)
              }
            }}
          >
            {reproduciendo ? 'Pausar' : 'Reproducir'}
          </button>

          <button
            disabled={periodos.length === 0}
            onClick={() => {
              setReproduciendo(false)
              setPeriodo(periodos[0])
            }}
          >
            Inicio
          </button>

          <button
            disabled={periodos.length === 0}
            onClick={() => {
              setReproduciendo(false)
              setPeriodo(periodos[periodos.length - 1])
            }}
          >
            Último
          </button>

        </div>

        <div className="consumo-legend">

          <strong>Distribución del consumo</strong>

          <div className="consumo-legend-unit">
            Unidad: {configuracionActual.unidad}
          </div>

          {configuracionActual.limites.map(
            (limite, index) => {

              const etiqueta = obtenerEtiquetaRango(
                configuracionActual.limites,
                index
              )

              return (
                <div className="consumo-legend-item" key={index}>

                  <span
                    className="consumo-color"
                    style={{
                      backgroundColor:
                        `rgba(${COLORES_RANGOS[index][0]},` +
                        `${COLORES_RANGOS[index][1]},` +
                        `${COLORES_RANGOS[index][2]},1)`
                    }}
                  />

                  <span>
                    {etiqueta} {configuracionActual.unidad}
                  </span>

                </div>
              )
            }
          )}

          <div className="consumo-legend-item">

            <span
              className="consumo-color"
              style={{
                backgroundColor:
                  `rgba(${COLORES_RANGOS[4][0]},` +
                  `${COLORES_RANGOS[4][1]},` +
                  `${COLORES_RANGOS[4][2]},1)`
              }}
            />

            <span>
              &gt; {
                configuracionActual.limites[
                  configuracionActual.limites.length - 1
                ]
              } {configuracionActual.unidad}
            </span>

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

        <div className="consumo-status">
          {cargando ? 'Cargando...' : mensaje}
        </div>

        <div className="consumo-total">
          Manzanas visibles: {totalManzanas}
        </div>

      </div>
    </div>
  )
}

export default Widget
