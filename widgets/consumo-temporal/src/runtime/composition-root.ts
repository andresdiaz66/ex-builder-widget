// Raíz de composición: único lugar que conoce las implementaciones concretas
import { CAMPOS, MANZANAS_URL, SECTOR_URL, UPL_URL } from './config'
import { ManzanaRepository } from './data/manzana-repository'
import { TerritorioRepository } from './data/territorio-repository'

export interface Repositorios {
  upl: TerritorioRepository
  sector: TerritorioRepository
  manzana: ManzanaRepository
}

export const crearRepositorios = (): Repositorios => ({
  upl: new TerritorioRepository({
    url: UPL_URL,
    campoCodigo: CAMPOS.upl.codigo,
    campoNombre: CAMPOS.upl.nombre,
    campoOrden: CAMPOS.upl.nombre
  }),
  sector: new TerritorioRepository({
    url: SECTOR_URL,
    campoCodigo: CAMPOS.sector.codigo,
    campoNombre: CAMPOS.sector.nombre,
    campoOrden: CAMPOS.sector.codigo
  }),
  manzana: new ManzanaRepository(MANZANAS_URL)
})
