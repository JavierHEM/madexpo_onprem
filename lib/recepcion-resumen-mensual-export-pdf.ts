import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildRecepcionResumenMensualReport,
  formatRecepcionMensualDateRange,
  type RecepcionResumenMensualReportData,
} from '@/lib/recepcion-resumen-mensual-report'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'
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

function drawReportPdf(
  doc: jsPDF,
  data: RecepcionResumenMensualReportData,
  logo: string | null
) {
  const margin = 14
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Resumen de Recepción Mensual',
    lineasExtra: [formatRecepcionMensualDateRange(data.fechaDesde, data.fechaHasta)],
    margin,
  })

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
    startY: y,
    head: [['Proveedor', 'Mts³ JAS', 'RUT proveedor', 'Diámetro medio']],
    body,
    styles: { fontSize: 9, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (!row) return
      if (String(row[0] ?? '') === 'Total mensual') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
  })
}

export function construirRecepcionResumenMensualPdf(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string,
  logo: string | null
): jsPDF {
  const report = buildRecepcionResumenMensualReport(rows, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  drawReportPdf(doc, report, logo)
  dibujarPiePaginas(doc)
  return doc
}

export async function exportRecepcionResumenMensualPdf(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirRecepcionResumenMensualPdf(rows, fechaDesde, fechaHasta, logo).save(
    buildFileName(fechaDesde, fechaHasta)
  )
}
