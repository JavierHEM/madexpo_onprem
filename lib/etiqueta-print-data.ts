/** Datos de etiqueta compartidos entre vista previa, HTML e impresión ZPL. */
export type PaqueteEtiquetaPrintData = {
  codigoQr: string
  codigo: string
  mq: string
  cc: string
  cat: string
  prod: string
  fechaLinea: string
  piezasVolLine: string
}

export type PaqueteEtiquetaSheetData = Omit<PaqueteEtiquetaPrintData, 'codigoQr'> & {
  qrLarge: string | null
  qrSmall: string | null
}
