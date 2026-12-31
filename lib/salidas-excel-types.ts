/** Línea de salida para el Excel (una por paquete). */
export type SalidaLineaExcel = {
  numeroDocumento: string
  fechaHora: string
  cliente: string
  tipoSalida: string
  estado: string
  producto: string
  codigoQr: string
  piezas: number
  m3: number
  /** Código del centro de costo del producto; vacío si no tiene. */
  centroCosto: string
}
