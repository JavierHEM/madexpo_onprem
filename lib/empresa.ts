/**
 * Datos de la empresa para encabezados de informes (impresión HTML y PDF).
 * Fuente: solicitud del cliente (César Soto, 24-11-2026).
 */
export const EMPRESA = {
  razonSocial: 'Maderas de Exportación Dos S.A.',
  nombreCorto: 'Madexpo',
  rut: '76.400.248-2',
  giro: 'Venta maderas, aserradero',
  ciudad: 'Osorno',
} as const

/** Logo servido desde /public (JPEG 800x216, fondo blanco). */
export const EMPRESA_LOGO_URL = '/logo-madexpo.jpg'
/** Relación ancho/alto del logo, para dimensionarlo sin deformar. */
export const EMPRESA_LOGO_ASPECT = 800 / 216

/** Verde corporativo (tomado del logo) para títulos, bandas y encabezados de tabla. */
export const EMPRESA_COLOR_PRIMARIO = '#1E6B35'
/** Mismo color en RGB, para jsPDF. */
export const EMPRESA_COLOR_PRIMARIO_RGB: [number, number, number] = [30, 107, 53]
/** Verde muy claro para fondos suaves (bandas de título, filas alternas). */
export const EMPRESA_COLOR_SUAVE = '#EEF5F0'
export const EMPRESA_COLOR_SUAVE_RGB: [number, number, number] = [238, 245, 240]

/** Líneas de texto del encabezado, en el orden pedido por el cliente. */
export function empresaLineas(): string[] {
  return [
    EMPRESA.razonSocial,
    `RUT ${EMPRESA.rut}`,
    `Giro: ${EMPRESA.giro}`,
    EMPRESA.ciudad,
  ]
}
