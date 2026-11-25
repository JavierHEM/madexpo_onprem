import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildRecepcionMensualReport,
  formatRecepcionMensualDateRange,
  type RecepcionMensualReportData,
} from '@/lib/recepcion-mensual-report'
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

function fmtNum(n: number, decimals = 3) {
  return round3(n).toLocaleString('es-CL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  })
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'recepcion_mensual_proveedores'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  else if (fechaDesde) fileName += `_desde_${fechaDesde}`
  else if (fechaHasta) fileName += `_hasta_${fechaHasta}`
  return `${fileName}.pdf`
}

function drawReportPdf(doc: jsPDF, data: RecepcionMensualReportData, logo: string | null) {
  const margin = 14
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Resumen de Recepción Mensual',
    lineasExtra: [formatRecepcionMensualDateRange(data.fechaDesde, data.fechaHasta)],
    margin,
  })

  const body: (string | number)[][] = []
  for (const f of data.filas) {
    body.push([
      f.proveedor,
      f.predio,
      f.rut,
      String(f.cantidad),
      fmtNum(f.mts3Jas),
      fmtNum(f.media),
      f.diametroModa,
      f.tipoMadera,
      f.largoTrozo,
    ])
    body.push([
      `Total proveedor: ${f.proveedor}`,
      f.predio,
      '',
      String(f.cantidad),
      fmtNum(f.mts3Jas),
      fmtNum(f.media),
      '',
      '',
      '',
    ])
  }

  if (data.filas.length > 0) {
    body.push([
      'Total mensual',
      '',
      '',
      String(data.totales.cantidad),
      fmtNum(data.totales.mts3Jas),
      fmtNum(data.totales.media),
      '',
      '',
      '',
    ])
  }

  autoTable(doc, {
    startY: y,
    head: [
      [
        'Proveedor',
        'Predio',
        'RUT',
        'Cantidad',
        'Mts³ JAS',
        'Media',
        'Diám. medio',
        'Tipo madera',
        'Largo trozo',
      ],
    ],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (!row) return
      const first = String(row[0] ?? '')
      if (first.startsWith('Total proveedor') || first === 'Total mensual') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
  })
}

export function construirRecepcionMensualPdf(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string,
  largoNominal: number,
  logo: string | null
): jsPDF {
  const report = buildRecepcionMensualReport(rows, fechaDesde, fechaHasta, largoNominal)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  drawReportPdf(doc, report, logo)
  dibujarPiePaginas(doc)
  return doc
}

export async function exportRecepcionMensualPdf(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string,
  largoNominal: number
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirRecepcionMensualPdf(rows, fechaDesde, fechaHasta, largoNominal, logo).save(
    buildFileName(fechaDesde, fechaHasta)
  )
}
