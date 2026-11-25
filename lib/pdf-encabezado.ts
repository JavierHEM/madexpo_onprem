import type { jsPDF } from 'jspdf'
import {
  EMPRESA,
  EMPRESA_COLOR_PRIMARIO_RGB,
  EMPRESA_COLOR_SUAVE_RGB,
  EMPRESA_LOGO_ASPECT,
  EMPRESA_LOGO_URL,
  empresaLineas,
} from '@/lib/empresa'
import { formatDateCL, getLocalDateISO } from '@/lib/date'

let logoCache: string | null | undefined

/** Margen lateral usado por el encabezado de cada documento (para alinear el pie). */
const margenPorDoc = new WeakMap<object, number>()

/**
 * Carga el logo de la empresa como dataURL (solo navegador). Nunca lanza:
 * si falla devuelve null y el PDF se genera sin logo.
 */
export async function cargarLogoEmpresa(): Promise<string | null> {
  if (logoCache) return logoCache
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null
  try {
    const res = await fetch(EMPRESA_LOGO_URL)
    if (!res.ok) return null
    const blob = await res.blob()
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
    if (dataUrl) logoCache = dataUrl
    return dataUrl
  } catch {
    return null
  }
}

export interface EncabezadoEmpresaOpts {
  logo: string | null
  titulo: string
  lineasExtra?: string[]
  margin?: number
}

/**
 * Dibuja el encabezado corporativo (logo + datos de empresa + fecha de emisión,
 * título y líneas informativas). Devuelve la coordenada Y donde puede comenzar
 * el contenido siguiente (tabla).
 */
export function dibujarEncabezadoEmpresa(doc: jsPDF, opts: EncabezadoEmpresaOpts): number {
  const margin = opts.margin ?? 14
  margenPorDoc.set(doc, margin)
  const pageW = doc.internal.pageSize.getWidth()
  const top = 10
  const logoH = 12
  const logoW = logoH * EMPRESA_LOGO_ASPECT
  let textX = margin

  if (opts.logo) {
    try {
      doc.addImage(opts.logo, 'JPEG', margin, top, logoW, logoH)
      textX = margin + logoW + 4
    } catch {
      textX = margin
    }
  }

  doc.setTextColor(0)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const lineas = empresaLineas()
  const lh = 3.4
  const lineasH = lh * lineas.length
  let ty = top + Math.max(3, (Math.max(logoH, lineasH) - lineasH) / 2 + 2.6)
  lineas.forEach((l, i) => {
    if (i === 0) doc.setFont('helvetica', 'bold')
    doc.text(l, textX, ty)
    if (i === 0) doc.setFont('helvetica', 'normal')
    ty += lh
  })

  doc.text(`Fecha emisión: ${formatDateCL(getLocalDateISO())}`, pageW - margin, top + 3, {
    align: 'right',
  })

  const lineY = top + Math.max(logoH, lineasH) + 3
  doc.setDrawColor(...EMPRESA_COLOR_PRIMARIO_RGB)
  doc.setLineWidth(0.6)
  doc.line(margin, lineY, pageW - margin, lineY)

  let y = lineY + 7
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...EMPRESA_COLOR_PRIMARIO_RGB)
  doc.text(opts.titulo, margin, y)
  doc.setTextColor(0)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  for (const l of opts.lineasExtra ?? []) {
    y += 5
    doc.text(l, margin, y)
  }
  return y + 6
}

/** Margen superior para páginas de continuación de tablas. */
export const PDF_MARGEN_SUPERIOR_CONTINUACION = 16
/** Margen inferior reservado para el pie de página. */
export const PDF_MARGEN_INFERIOR = 14

/** Estilos corporativos para autoTable: encabezado verde con texto blanco y filas alternas suaves. */
export function estiloTablaEmpresa() {
  return {
    headStyles: {
      fillColor: EMPRESA_COLOR_PRIMARIO_RGB,
      textColor: 255,
      fontStyle: 'bold' as const,
    },
    alternateRowStyles: { fillColor: EMPRESA_COLOR_SUAVE_RGB },
  }
}

/** Márgenes estándar de tabla (deja espacio superior en páginas de continuación y pie). */
export function margenTablaEmpresa(margin: number) {
  return {
    top: PDF_MARGEN_SUPERIOR_CONTINUACION,
    bottom: PDF_MARGEN_INFERIOR,
    left: margin,
    right: margin,
  }
}

/** Dibuja el pie en todas las páginas: empresa a la izquierda, "Página n de m" a la derecha. */
export function dibujarPiePaginas(doc: jsPDF, margin = margenPorDoc.get(doc) ?? 10): void {
  const total = doc.getNumberOfPages()
  const w = doc.internal.pageSize.getWidth()
  const h = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= total; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(120)
    doc.setDrawColor(200)
    doc.setLineWidth(0.2)
    doc.line(margin, h - 10, w - margin, h - 10)
    doc.text(`SIGO Madexpo · ${EMPRESA.razonSocial}`, margin, h - 6)
    doc.text(`Página ${i} de ${total}`, w - margin, h - 6, { align: 'right' })
  }
  doc.setTextColor(0)
}
