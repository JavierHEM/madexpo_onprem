export type RecepcionDetalleRow = {
  nombre: string
  medida: string
  cantidad: number
  cantidadRechazo: number
  mts3: string
  mts3Rechazo: string
}

export type RecepcionRow = {
  id: number
  numeroGuia: string
  fecha: string
  m3Jas: number
  m3Rechazo: number
  proveedor: { nombre: string } | null
  predio: { nombre: string } | null
  patente: string | null
  chofer: string | null
  tipoMadera: string | null
  observaciones: string | null
  detalles: RecepcionDetalleRow[]
}
