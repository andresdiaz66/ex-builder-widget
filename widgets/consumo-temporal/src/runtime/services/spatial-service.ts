
import * as geometryEngine from 'esri/geometry/geometryEngine'
import * as projection from 'esri/geometry/projection'
import { ESTRATEGIA_PERTENENCIA } from '../config'
import type { ManzanaRepository } from '../data/manzana-repository'
import type { ManzanaGeometria, Territorio } from '../types'


const cacheProyecciones = new WeakMap<object, Map<string, __esri.Geometry>>()

const claveSr = (sr: __esri.SpatialReference): string =>
  sr.wkid != null ? `wkid:${sr.wkid}` : `wkt:${sr.wkt}`

export const proyectar = async (
  geometria: __esri.Geometry,
  destino: __esri.SpatialReference
): Promise<__esri.Geometry> => {
  if (geometria.spatialReference.equals(destino)) return geometria

  await projection.load()

  const clave = claveSr(destino)
  let porSr = cacheProyecciones.get(geometria)
  const enCache = porSr?.get(clave)
  if (enCache) return enCache

  const resultado = projection.project(geometria, destino) as __esri.Geometry | null
  if (!resultado) {
    throw new Error('No fue posible proyectar la geometría al sistema de coordenadas requerido.')
  }

  if (!porSr) {
    porSr = new Map()
    cacheProyecciones.set(geometria, porSr)
  }
  porSr.set(clave, resultado)
  return resultado
}



export const filtrarSectoresPorTraslape = (
  sectores: Territorio[],
  referencia: __esri.Geometry,
  umbral: number
): Territorio[] => {
  if (umbral <= 0) return sectores

  return sectores.filter(sector => {
    const interseccion = geometryEngine.intersect(
      sector.geometry,
      referencia
    ) as __esri.Geometry | null

    if (!interseccion || interseccion.type !== 'polygon') return false

    const areaSector = Math.abs(geometryEngine.planarArea(sector.geometry as __esri.Polygon))
    const areaTraslape = Math.abs(geometryEngine.planarArea(interseccion as __esri.Polygon))

    return areaSector > 0 && areaTraslape / areaSector >= umbral
  })
}


export interface EstrategiaPertenencia {
  filtrar: (manzanas: ManzanaGeometria[], territorio: __esri.Geometry) => ManzanaGeometria[]
}


export const pertenenciaPorInterseccion: EstrategiaPertenencia = {
  filtrar: manzanas => manzanas
}


export const pertenenciaPorCentroide: EstrategiaPertenencia = {
  filtrar: (manzanas, territorio) =>
    manzanas.filter(manzana => {
      const centroide = (manzana.geometry as __esri.Polygon).centroid
      return centroide != null && geometryEngine.contains(territorio, centroide)
    })
}

const estrategiaPertenencia: EstrategiaPertenencia =
  ESTRATEGIA_PERTENENCIA === 'centroide'
    ? pertenenciaPorCentroide
    : pertenenciaPorInterseccion


export const consultarManzanasDelAmbito = async (
  repositorio: ManzanaRepository,
  view: __esri.MapView,
  territorio: Territorio | null
): Promise<ManzanaGeometria[]> => {
  if (!territorio) {
    return await repositorio.consultarPorGeometria(view.extent, view.spatialReference)
  }

  const territorioEnVista = await proyectar(territorio.geometry, view.spatialReference)

  const candidatas = await repositorio.consultarPorGeometria(
    territorioEnVista,
    view.spatialReference
  )

  return estrategiaPertenencia.filtrar(candidatas, territorioEnVista)
}
