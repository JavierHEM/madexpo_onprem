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
  proveedor: { nombre: string; rut?: string | null } | null
  predio: { nombre: string } | null
  /** Foto guardada en la recepción (fallback: valor actual del predio). */
  predioRol: string | null
  predioCertificacion: string | null
  patente: string | null
  chofer: string | null
  tipoMadera: string | null
  observaciones: string | null
  detalles: RecepcionDetalleRow[]
}
