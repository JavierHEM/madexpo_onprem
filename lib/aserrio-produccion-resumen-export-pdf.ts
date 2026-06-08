import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildAserrioResumenMaquinaReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
  labelMaquinaFiltro,
} from '@/lib/aserrio-produccion-resumen-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
import { formatDateCL, getLocalDateISO } from '@/lib/date'

function round3(n: number) {
  return Math.round(n * 1000) / 1000
}

function fmtNum(n: number) {
  return round3(n).toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'resumen_produccion_maquina'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function exportAserrioResumenMaquinaPdf(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  maquinaId?: string | null,
  maquinaNombre?: string | null
): void {
  const report = buildAserrioResumenMaquinaReport(
    rows,
    fechaDesde,
    fechaHasta,
    maquinaId,
    maquinaNombre
  )
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 14
  let y = 16

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Resumen de producción por máquina', margin, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text('MADEXPO — SIGO On-Prem · Aserradero', margin, y)
  y += 5
  doc.text(formatAserrioReportDateRange(report.fechaDesde, report.fechaHasta), margin, y)
  y += 5
  doc.text(formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta), margin, y)
  y += 5
  doc.text(`Máquina: ${labelMaquinaFiltro(report.maquinaFiltro)}`, margin, y)
  y += 5
  doc.text(`Fecha emisión: ${formatDateCL(getLocalDateISO())}`, margin, y)

  const body: (string | number)[][] = report.filas.map((f) => [
    f.maquina,
    f.codigo,
    String(f.registros),
    String(f.totalPiezas),
    fmtNum(f.totalMts3),
    String(f.paquetes),
  ])
  if (report.filas.length > 0) {
    body.push([
      'Totales',
      '',
      String(report.totales.registros),
      String(report.totales.totalPiezas),
      fmtNum(report.totales.totalMts3),
      String(report.totales.paquetes),
    ])
  }

  autoTable(doc, {
    startY: y + 6,
    head: [['Máquina', 'Código', 'Registros', 'Total piezas', 'Total m³', 'Paquetes']],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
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
