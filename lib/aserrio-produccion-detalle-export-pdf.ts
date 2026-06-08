import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildAserrioProduccionDetalleReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
} from '@/lib/aserrio-produccion-detalle-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
import { formatDateCL, getLocalDateISO } from '@/lib/date'

function round3(n: number) {
  return Math.round(n * 1000) / 1000
}

function fmtNum(n: number) {
  return round3(n).toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'detalle_produccion_aserradero'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function exportAserrioProduccionDetallePdf(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildAserrioProduccionDetalleReport(rows, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 10
  let y = 14

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Detalle de producción en aserradero', margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('MADEXPO — SIGO On-Prem', margin, y)
  y += 4
  doc.text(formatAserrioReportDateRange(report.fechaDesde, report.fechaHasta), margin, y)
  y += 4
  doc.text(formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta), margin, y)
  y += 4
  doc.text(`Fecha emisión: ${formatDateCL(getLocalDateISO())}`, margin, y)

  const body: (string | number)[][] = report.filas.map((f) => [
    formatDateCL(f.fecha),
    f.turno,
    f.maquina,
    f.producto,
    f.piezas,
    fmtNum(f.mts3),
    f.codigoQr,
  ])
  if (report.filas.length > 0) {
    body.push([
      'Totales',
      '',
      '',
      '',
      String(report.totales.piezas),
      fmtNum(report.totales.mts3),
      `${report.totales.registros} reg.`,
    ])
  }

  autoTable(doc, {
    startY: y + 5,
    head: [['Fecha', 'Turno', 'Máquina', 'Producto', 'Piezas', 'm³', 'QR']],
    body,
    styles: { fontSize: 7, cellPadding: 1.5 },
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: 'bold' },
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (row && String(row[0]) === 'Totales') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: { left: margin, right: margin },
  })

  doc.save(buildFileName(fechaDesde, fechaHasta))
}
