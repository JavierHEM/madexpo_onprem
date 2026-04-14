/** Documento: borrador → confirmada; anulada revierte paquetes. */
export const SALIDA_DOC_ESTADO = {
  borrador: 'borrador',
  confirmada: 'confirmada',
  anulada: 'anulada',
} as const

/** Encabezado: tipo operativo (no reemplaza ERP). */
export const SALIDA_TIPO = {
  venta: 'venta',
  traslado: 'traslado',
  muestra: 'muestra',
} as const

export type SalidaTipoKey = keyof typeof SALIDA_TIPO

/** Origen de la línea (cámara de secado usa paquete aserradero → aserradero). */
export const SALIDA_ORIGEN = {
  aserradero: 'aserradero',
  re_aserrío: 're_aserrío',
  remanufactura: 'remanufactura',
} as const

export type SalidaOrigenKey = keyof typeof SALIDA_ORIGEN

/** Etiqueta legible del sector de origen (solo UI; sin Prisma — usable en cliente). */
export function origenLabel(origen: SalidaOrigenKey | string): string {
  switch (origen) {
    case SALIDA_ORIGEN.aserradero:
      return 'Aserradero / cámara'
    case SALIDA_ORIGEN.re_aserrío:
      return 'Re-aserrío'
    case SALIDA_ORIGEN.remanufactura:
      return 'Remanufactura'
    default:
      return String(origen)
  }
}

/** Marca paquete fuera de circulación operativa. */
export const PAQUETE_ESTADO_SALIDA = 'salida'
