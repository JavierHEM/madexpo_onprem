import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildRecepcionResumenMensualReport,
  formatRecepcionMensualDateRange,
  type RecepcionResumenMensualReportData,
} from '@/lib/recepcion-resumen-mensual-report'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'
import { formatDateCL, getLocalDateISO } from '@/lib/date'

function round3(n: number) {
  return Math.round(n * 1000) / 1000
}

function fmtNum(n: number) {
  return round3(n).toLocaleString('es-CL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  })
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'resumen_recepcion_mensual'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  else if (fechaDesde) fileName += `_desde_${fechaDesde}`
  else if (fechaHasta) fileName += `_hasta_${fechaHasta}`
  return `${fileName}.pdf`
}

function drawReportPdf(doc: jsPDF, data: RecepcionResumenMensualReportData) {
  const margin = 14
  let y = 16

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Resumen de Recepción Mensual', margin, y)

  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text('MADEXPO — SIGO On-Prem', margin, y)

  y += 5
  doc.text(formatRecepcionMensualDateRange(data.fechaDesde, data.fechaHasta), margin, y)

  y += 5
  doc.text(`Fecha emisión: ${formatDateCL(getLocalDateISO())}`, margin, y)

  const body: (string | number)[][] = data.filas.map((f) => [
    f.proveedor,
    fmtNum(f.mts3Jas),
    f.rut,
    f.diametroModa,
  ])

  if (data.filas.length > 0) {
    body.push([
      'Total mensual',
      fmtNum(data.totales.mts3Jas),
      '',
      data.totales.diametroModa,
    ])
  }

  autoTable(doc, {
    startY: y + 6,
    head: [['Proveedor', 'Mts³ JAS', 'RUT proveedor', 'Diámetro medio']],
    body,
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: 'bold' },
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (!row) return
      if (String(row[0] ?? '') === 'Total mensual') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: { left: margin, right: margin },
  })
}

export function exportRecepcionResumenMensualPdf(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildRecepcionResumenMensualReport(rows, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  drawReportPdf(doc, report)
  doc.save(buildFileName(fechaDesde, fechaHasta))
}
