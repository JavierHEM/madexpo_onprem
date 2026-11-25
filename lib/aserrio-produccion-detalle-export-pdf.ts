import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildAserrioProduccionDetalleReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
} from '@/lib/aserrio-produccion-detalle-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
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

function fmtNum(n: number) {
  return round3(n).toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'detalle_produccion_aserradero'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function construirAserrioProduccionDetallePdf(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  logo: string | null
): jsPDF {
  const report = buildAserrioProduccionDetalleReport(rows, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 10
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Detalle de producción en aserradero',
    lineasExtra: [
      formatAserrioReportDateRange(report.fechaDesde, report.fechaHasta),
      formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta),
    ],
    margin,
  })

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
    startY: y,
    head: [['Fecha', 'Turno', 'Máquina', 'Producto', 'Piezas', 'm³', 'QR']],
    body,
    styles: { fontSize: 7, cellPadding: 1.5 },
    ...estiloTablaEmpresa(),
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (row && String(row[0]) === 'Totales') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
  })

  dibujarPiePaginas(doc)

  return doc
}

export async function exportAserrioProduccionDetallePdf(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirAserrioProduccionDetallePdf(rows, fechaDesde, fechaHasta, logo).save(
    buildFileName(fechaDesde, fechaHasta)
  )
}
