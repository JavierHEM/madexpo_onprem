export type ConsultaQrOrigen = 'aserradero' | 're_aserrío' | 'remanufactura'

export type ConsultaQrPaqueteResumen = {
  origen: ConsultaQrOrigen
  id: string
  codigoQr: string
  etiqueta: string
  estado: string | null
  /** Sector donde se creó el paquete (primer QR de la cadena). */
  sectorOrigen: string
  /** Sector donde se encuentra actualmente el producto. */
  sectorActual: string
  sectorActualDetalle: string | null
  /** El QR escaneado sigue habilitado para operación. */
  qrConsultadoEsVigente: boolean
  /** QR activo actual si difiere del consultado. */
  codigoQrVigente: string | null
  cantidadPiezas: number
  m3: number
  productoNombre: string | null
  categoriaNombre: string | null
  centroCostoNombre: string | null
  maquinaNombre: string | null
  fechaProduccion: string | null
  tipoSalida: string | null
  espesor: number | null
  largo: number | null
  ancho: number | null
}

export type ConsultaQrHistorialQr = {
  orden: number
  origen: ConsultaQrOrigen
  codigoQr: string
  etiqueta: string
  estado: string | null
  sectorCreacion: string
  fechaCreacion: string | null
  esConsultado: boolean
  qrHabilitado: boolean
  motivoInhabilitacion: string | null
  reemplazadoPorCodigos: string[]
}

export type ConsultaQrMovimiento = {
  id: string
  fecha: string
  tipo: string
  sector: string
  detalle: string
  referencia: string | null
}

export type ConsultaQrPaqueteVinculado = {
  origen: ConsultaQrOrigen
  codigoQr: string
  etiqueta: string
  estado: string | null
  rol: 'actual' | 'origen' | 'derivado'
}

export type ConsultaQrResult = {
  paquete: ConsultaQrPaqueteResumen
  /** Cadena cronológica de QR (incluye inhabilitados y reemplazos). */
  historialQr: ConsultaQrHistorialQr[]
  /** @deprecated Usar historialQr */
  vinculados: ConsultaQrPaqueteVinculado[]
  movimientos: ConsultaQrMovimiento[]
  /** Datos para reimprimir etiqueta del paquete consultado. */
  impresion: {
    codigoQr: string
    etiqueta: string
    cantidadPiezas: number
    fechaProduccion: string | null
    maquinaNombre: string | null
    productoNombre: string | null
    m3: number | null
  }
}

export type ConsultaQrError = { ok: false; error: string }
export type ConsultaQrOk = { ok: true; data: ConsultaQrResult }
export type ConsultaQrResponse = ConsultaQrOk | ConsultaQrError

export function origenLabel(o: ConsultaQrOrigen): string {
  if (o === 'aserradero') return 'Aserradero'
  if (o === 're_aserrío') return 'Re-aserrío'
  return 'Remanufactura'
}
