import * as XLSX from 'xlsx'
import {
  buildRecepcionDetalleProveedorReport,
  formatRecepcionDetalleProveedorPeriodo,
} from '@/lib/recepcion-detalle-proveedor-report'
import type { ProveedorReportOption } from '@/lib/server/recepciones-report-data'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'
import { formatDateCL } from '@/lib/date'

function buildFileName(proveedor: ProveedorReportOption, fechaDesde: string, fechaHasta: string) {
  const slug = proveedor.nombre.replace(/[^\w.-]+/g, '_').slice(0, 40)
  let fileName = `detalle_recepcion_${slug}`
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportRecepcionDetalleProveedorExcel(
  rows: RecepcionMensualSourceRow[],
  proveedor: ProveedorReportOption,
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildRecepcionDetalleProveedorReport(rows, proveedor, fechaDesde, fechaHasta)

  const sheetRows: (string | number)[][] = [
    ['Proveedor', report.proveedor.nombre],
    ['RUT', report.proveedor.rut],
    ['Período', formatRecepcionDetalleProveedorPeriodo(report.fechaDesde, report.fechaHasta)],
    [],
    [
      'Nº documento',
      'Fecha',
      'Predio',
      'Cant. trozos',
      'Mts³ JAS',
      'Media',
      'Diám. medio',
    ],
    ...report.filas.map((f) => [
      f.numeroDocumento,
      formatDateCL(f.fecha),
      f.predio,
      f.cantidadTrozos,
      f.mts3Jas,
      f.media,
      f.diametroModa,
    ]),
  ]

  if (report.filas.length > 0) {
    sheetRows.push([
      'Totales',
      '',
      '',
      report.totales.cantidadTrozos,
      report.totales.mts3Jas,
      report.totales.media,
      report.totales.diametroModa,
    ])
  }

  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  ws['!cols'] = [
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 12 },
  ]
  XLSX.utils.book_append_sheet(wb, ws, 'Detalle proveedor')
  XLSX.writeFile(wb, buildFileName(proveedor, fechaDesde, fechaHasta))
}
