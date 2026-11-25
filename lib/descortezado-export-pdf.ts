import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildDescortezadoReport,
  formatReportDateRange,
  type DescortezadoReportData,
} from '@/lib/descortezado-report'
import type { DescortezadoProductionRow } from '@/components/descortezado/types'
import {
  cargarLogoEmpresa,
  dibujarEncabezadoEmpresa,
  dibujarPiePaginas,
  estiloTablaEmpresa,
  margenTablaEmpresa,
} from '@/lib/pdf-encabezado'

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

function drawReportPdf(doc: jsPDF, data: DescortezadoReportData, logo: string | null) {
  const margin = 14
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Reporte de Producción Área Descortezador',
    lineasExtra: [formatReportDateRange(data.fechaDesde, data.fechaHasta)],
    margin,
  })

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
    startY: y,
    head: [['Diámetro', 'Nº trozos', 'Volumen m³', 'Volumen JAS m³', 'Cant rechazo', 'JAS m³ rechazo']],
    body: mainBody,
    styles: { fontSize: 9, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    footStyles: { fontStyle: 'bold' },
    didParseCell(hook) {
      const lastRow = mainBody.length - 1
      if (hook.section === 'body' && hook.row.index === lastRow) {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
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
    ...estiloTablaEmpresa(),
    didParseCell(hook) {
      if (hook.section === 'body' && hook.row.index === 2) {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
  })
}

/** Reporte agregado por diámetro (formato cliente) en PDF. */
export function construirDescortezadoReportPdf(
  production: DescortezadoProductionRow[],
  fechaDesde: string,
  fechaHasta: string,
  logo: string | null
): jsPDF {
  const report = buildDescortezadoReport(production, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  drawReportPdf(doc, report, logo)
  dibujarPiePaginas(doc)
  return doc
}

export async function exportDescortezadoReportPdf(
  production: DescortezadoProductionRow[],
  fechaDesde: string,
  fechaHasta: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirDescortezadoReportPdf(production, fechaDesde, fechaHasta, logo).save(
    buildFileName(fechaDesde, fechaHasta)
  )
}
