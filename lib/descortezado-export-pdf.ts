import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildDescortezadoReport,
  formatReportDateRange,
  type DescortezadoReportData,
} from '@/lib/descortezado-report'
import type { DescortezadoProductionRow } from '@/components/descortezado/types'

function round3(n: number) {
  return Math.round(n * 1000) / 1000
}

function fmtNum(n: number) {
  return round3(n).toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'reporte_descortezador'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  else if (fechaDesde) fileName += `_desde_${fechaDesde}`
  else if (fechaHasta) fileName += `_hasta_${fechaHasta}`
  return `${fileName}.pdf`
}

function drawReportPdf(doc: jsPDF, data: DescortezadoReportData) {
  const margin = 14
  let y = 18

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('Reporte de Producción Área Descortezador', margin, y)

  y += 8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(formatReportDateRange(data.fechaDesde, data.fechaHasta), margin, y)

  const mainBody = data.filas.map((f) => [
    f.diametro,
    String(f.trozos),
    fmtNum(f.volumenM3),
    fmtNum(f.volumenJasM3),
    String(f.cantRechazo),
    fmtNum(f.jasRechazoM3),
  ])

  mainBody.push([
    data.subtotales.diametro,
    String(data.subtotales.trozos),
    fmtNum(data.subtotales.volumenM3),
    fmtNum(data.subtotales.volumenJasM3),
    String(data.subtotales.cantRechazo),
    fmtNum(data.subtotales.jasRechazoM3),
  ])

  autoTable(doc, {
    startY: y + 6,
    head: [['Diámetro', 'Nº trozos', 'Volumen m³', 'Volumen JAS m³', 'Cant rechazo', 'JAS m³ rechazo']],
    body: mainBody,
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: 'bold' },
    footStyles: { fontStyle: 'bold' },
    didParseCell(hook) {
      const lastRow = mainBody.length - 1
      if (hook.section === 'body' && hook.row.index === lastRow) {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: { left: margin, right: margin },
  })

  const afterMain = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Resumen de rechazo', margin, afterMain + 12)

  autoTable(doc, {
    startY: afterMain + 16,
    head: [['', 'Valor', 'm³', 'm³ JAS']],
    body: [
      [
        'Rechazo por sistema',
        String(data.rechazoSistema.valor),
        fmtNum(data.rechazoSistema.m3),
        fmtNum(data.rechazoSistema.jasM3),
      ],
      [
        'Rechazo manual',
        String(data.rechazoManual.valor),
        fmtNum(data.rechazoManual.m3),
        fmtNum(data.rechazoManual.jasM3),
      ],
      [
        'Totales',
        String(data.rechazoTotales.valor),
        fmtNum(data.rechazoTotales.m3),
        fmtNum(data.rechazoTotales.jasM3),
      ],
    ],
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: 'bold' },
    didParseCell(hook) {
      if (hook.section === 'body' && hook.row.index === 2) {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: { left: margin, right: margin },
  })
}

/** Reporte agregado por diámetro (formato cliente) en PDF. */
export function exportDescortezadoReportPdf(
  production: DescortezadoProductionRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildDescortezadoReport(production, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  drawReportPdf(doc, report)
  doc.save(buildFileName(fechaDesde, fechaHasta))
}
