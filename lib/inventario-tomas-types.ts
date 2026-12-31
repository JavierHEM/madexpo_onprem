export type InventarioTomaListRow = {
  id: string
  fechaInventario: string
  responsableNombre: string
  sectorId: string
  sectorNombre: string
  subsectorId: string
  subsectorNombre: string
  lineasCount: number
  productosCount: number
  totalPiezas: number
  createdAt: string
}

export type InventarioTomaConsolidadoRow = {
  productoId: string
  productoNombre: string
  piezasTotales: number
  mts3Unit: string
  mts3Total: number
}

export type InventarioTomaLineaRow = {
  id: string
  tipo: 'qr' | 'manual'
  productoNombre: string
  cantidadPiezas: number
  codigoQr: string | null
  origenPaquete: string | null
  mts3Linea: number
  /** Código del centro de costo del producto (p. ej. «MV»). */
  centroCosto: string | null
}

export type InventarioTomaDetalle = {
  id: string
  fechaInventario: string
  responsableNombre: string
  sectorId: string
  sectorNombre: string
  subsectorId: string
  subsectorNombre: string
  createdAt: string
  lineasCount: number
  totalPiezas: number
  totalM3: number
  consolidado: InventarioTomaConsolidadoRow[]
  lineas: InventarioTomaLineaRow[]
}
