import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildRecepcionDetalleProveedorReport,
  formatRecepcionDetalleProveedorDateRange,
  formatRecepcionDetalleProveedorPeriodo,
  type RecepcionDetalleProveedorReportData,
} from '@/lib/recepcion-detalle-proveedor-report'
import type { ProveedorReportOption } from '@/lib/server/recepciones-report-data'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'
import { formatDateCL } from '@/lib/date'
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

function buildFileName(proveedor: ProveedorReportOption, fechaDesde: string, fechaHasta: string) {
  const slug = proveedor.nombre.replace(/[^\w.-]+/g, '_').slice(0, 40)
  let fileName = `detalle_recepcion_${slug}`
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

function drawReportPdf(
  doc: jsPDF,
  data: RecepcionDetalleProveedorReportData,
  logo: string | null
) {
  const margin = 14
  let y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Detalle de recepción por proveedor',
    lineasExtra: [formatRecepcionDetalleProveedorDateRange(data.fechaDesde, data.fechaHasta)],
    margin,
  })

  y += 2
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text(data.proveedor.nombre, margin, y)
  doc.setFont('helvetica', 'normal')
  doc.text(`RUT: ${data.proveedor.rut}`, doc.internal.pageSize.getWidth() - margin, y, {
    align: 'right',
  })

  y += 6
  doc.setFontSize(9)
  doc.text(formatRecepcionDetalleProveedorPeriodo(data.fechaDesde, data.fechaHasta), margin, y)

  const body: (string | number)[][] = data.filas.map((f) => [
    f.numeroDocumento,
    formatDateCL(f.fecha),
    f.predio,
    String(f.cantidadTrozos),
    fmtNum(f.mts3Jas),
    fmtNum(f.media),
    f.diametroModa,
  ])

  if (data.filas.length > 0) {
    body.push([
      'Totales',
      '',
      '',
      String(data.totales.cantidadTrozos),
      fmtNum(data.totales.mts3Jas),
      fmtNum(data.totales.media),
      data.totales.diametroModa,
    ])
  }

  autoTable(doc, {
    startY: y + 6,
    head: [
      [
        'Nº documento',
        'Fecha',
        'Predio',
        'Cant. trozos',
        'Mts³ JAS',
        'Media',
        'Diám. medio',
      ],
    ],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (!row) return
      if (String(row[0] ?? '') === 'Totales') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
  })
}

export function construirRecepcionDetalleProveedorPdf(
  rows: RecepcionMensualSourceRow[],
  proveedor: ProveedorReportOption,
  fechaDesde: string,
  fechaHasta: string,
  logo: string | null
): jsPDF {
  const report = buildRecepcionDetalleProveedorReport(rows, proveedor, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  drawReportPdf(doc, report, logo)
  dibujarPiePaginas(doc)
  return doc
}

export async function exportRecepcionDetalleProveedorPdf(
  rows: RecepcionMensualSourceRow[],
  proveedor: ProveedorReportOption,
  fechaDesde: string,
  fechaHasta: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirRecepcionDetalleProveedorPdf(rows, proveedor, fechaDesde, fechaHasta, logo).save(
    buildFileName(proveedor, fechaDesde, fechaHasta)
  )
}
