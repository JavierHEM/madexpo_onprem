import {
  ETIQUETA_HEIGHT_MM,
  ETIQUETA_UPPER_MM,
  ETIQUETA_WIDTH_MM,
} from '@/lib/etiqueta-dimensions'
import type { PaqueteEtiquetaPrintData } from '@/lib/etiqueta-print-data'

export type ZebraDpi = 203 | 300

export type EtiquetaZplOptions = {
  dpi?: ZebraDpi
}

function dotsPerMm(dpi: ZebraDpi): number {
  return dpi === 300 ? 12 : 8
}

function mm(dpi: ZebraDpi, value: number): number {
  return Math.round(value * dotsPerMm(dpi))
}

/** Ancho aproximado del símbolo QR modelo 2 (códigos cortos tipo ASE-MV-00001). */
function estimateQrWidthDots(mag: number): number {
  return 33 * mag
}

/** Escapa caracteres reservados en campos ZPL (^ ~). */
export function escapeZplField(value: string): string {
  return value.replace(/\^/g, '^^').replace(/~/g, '~~')
}

function zplText(x: number, y: number, fontH: number, fontW: number, text: string): string {
  return `^FO${x},${y}^A0N,${fontH},${fontW}^FD${escapeZplField(text)}^FS`
}

function zplTextBlock(
  x: number,
  y: number,
  width: number,
  maxLines: number,
  lineGap: number,
  fontH: number,
  fontW: number,
  align: 'L' | 'C' | 'R',
  text: string
): string {
  return `^FO${x},${y}^FB${width},${maxLines},${lineGap},${align},0^A0N,${fontH},${fontW}^FD${escapeZplField(text)}^FS`
}

function zplQr(x: number, y: number, mag: number, payload: string): string {
  return `^FO${x},${y}^BQN,2,${mag}^FDQA,${escapeZplField(payload)}^FS`
}

/** Desplazamiento extra del talón respecto al prepicado (mm). */
const STUB_BELOW_PERF_MM = 1.25

/** Layout calibrado contra etiqueta física 100×100 mm (ZT411 203 dpi). */
function layoutForDpi(dpi: ZebraDpi, labelW: number) {
  const m = (v: number) => mm(dpi, v)
  const pad = m(1.5)

  const qrLgMag = dpi === 300 ? 8 : 10
  const qrSmMag = dpi === 300 ? 4 : 4
  const qrLgW = estimateQrWidthDots(qrLgMag)
  const qrSmW = estimateQrWidthDots(qrSmMag)

  return {
    pad,
    // Cabecera
    brandFont: m(4.2),
    fechaLabelFont: m(2.6),
    fechaValorFont: m(2.8),
    // Bloque datos izquierda
    codigoFont: m(4),
    mqFont: m(3.2),
    lineaFont: m(2.8),
    piezasFont: m(3.4),
    // QR grande ~41 mm / chico ~16.5 mm (203 dpi, mag 10 / 4)
    qrLgMag,
    qrSmMag,
    qrLgX: labelW - qrLgW - pad,
    qrLgY: m(5.5),
    qrSmX: pad,
    qrSmY: mm(dpi, ETIQUETA_UPPER_MM) + m(STUB_BELOW_PERF_MM),
    // Caja producto
    prodBoxY: m(43),
    prodBoxH: m(29),
    prodFont: m(7.2),
    prodLineGap: m(1),
    // Talón
    stubPillFont: m(2.8),
    stubProdFont: m(3),
    codigoSmFont: m(2.2),
    pillX: qrSmW + pad + m(1.5),
    qrSmW,
  }
}

/**
 * Genera ZPL para etiqueta Madexpo 100×100 mm (zona superior 75 mm + talón 25 mm).
 * Pensado para Zebra ZT411 en red (203 dpi por defecto).
 */
export function buildPaqueteEtiquetaZpl(
  data: PaqueteEtiquetaPrintData,
  options: EtiquetaZplOptions = {}
): string {
  const dpi: ZebraDpi = options.dpi === 300 ? 300 : 203
  const labelW = mm(dpi, ETIQUETA_WIDTH_MM)
  const labelH = mm(dpi, ETIQUETA_HEIGHT_MM)
  const upperH = mm(dpi, ETIQUETA_UPPER_MM)
  const stubH = labelH - upperH

  const L = layoutForDpi(dpi, labelW)
  const m = mm.bind(null, dpi)
  const qrPayload = data.codigoQr.trim() || data.codigo.trim()
  const fechaColW = m(50)

  const lines: string[] = [
    '^XA',
    '^CI28',
    `^PW${labelW}`,
    `^LL${labelH}`,
    '^LH0,0',
    zplText(L.pad, m(1.2), L.brandFont, L.brandFont, 'Madexpo'),
    zplText(labelW - fechaColW - L.pad, m(1), L.fechaLabelFont, L.fechaLabelFont, 'Fecha Produccion'),
    zplText(labelW - fechaColW - L.pad, m(3.8), L.fechaValorFont, L.fechaValorFont, data.fechaLinea),
    zplText(L.pad, m(7.5), L.codigoFont, L.codigoFont, data.codigo),
  ]

  let yDatos = m(12)
  if (data.mq) {
    lines.push(zplText(L.pad, yDatos, L.mqFont, L.mqFont, data.mq.toUpperCase()))
    yDatos += m(3.6)
  }
  if (data.cc) {
    lines.push(zplText(L.pad, yDatos, L.lineaFont, L.lineaFont, data.cc))
    yDatos += m(3.2)
  }
  if (data.cat) {
    lines.push(zplText(L.pad, yDatos, L.lineaFont, L.lineaFont, data.cat))
    yDatos += m(3.2)
  }
  lines.push(zplText(L.pad, yDatos + m(0.3), L.piezasFont, L.piezasFont, data.piezasVolLine))

  lines.push(zplQr(L.qrLgX, L.qrLgY, L.qrLgMag, qrPayload))

  const prodBoxW = labelW - L.pad * 2
  lines.push(
    `^FO${L.pad},${L.prodBoxY}^GB${prodBoxW},${L.prodBoxH},${Math.max(2, m(0.45))},B,0^FS`
  )
  lines.push(
    zplTextBlock(
      L.pad + m(0.8),
      L.prodBoxY + m(1.5),
      prodBoxW - m(1.6),
      2,
      L.prodLineGap,
      L.prodFont,
      L.prodFont,
      'C',
      data.prod || '—'
    )
  )

  lines.push(zplQr(L.qrSmX, L.qrSmY, L.qrSmMag, qrPayload))

  const codigoSmY = L.qrSmY + L.qrSmW + m(0.35)
  lines.push(
    zplTextBlock(
      L.qrSmX,
      codigoSmY,
      L.qrSmW,
      1,
      0,
      L.codigoSmFont,
      L.codigoSmFont,
      'C',
      data.codigo
    )
  )

  const pillW = labelW - L.pillX - L.pad
  const pillRowH = Math.floor((stubH - m(2)) / 3.2)
  let pillY = L.qrSmY + m(0.3)

  lines.push(
    zplTextBlock(
      L.pillX,
      pillY,
      pillW,
      1,
      m(0.6),
      L.stubPillFont,
      L.stubPillFont,
      'R',
      `Centro Costo ${data.cc || '—'}`
    )
  )
  pillY += pillRowH
  lines.push(
    zplTextBlock(
      L.pillX,
      pillY,
      pillW,
      1,
      m(0.6),
      L.stubPillFont,
      L.stubPillFont,
      'R',
      `Maquina ${data.mq || '—'}`
    )
  )
  pillY += pillRowH
  lines.push(
    zplTextBlock(
      L.pillX,
      pillY,
      pillW,
      2,
      m(0.8),
      L.stubProdFont,
      L.stubProdFont,
      'R',
      `Nombre Producto ${data.prod || '—'}`
    )
  )

  lines.push('^XZ')
  return lines.join('\n')
}
