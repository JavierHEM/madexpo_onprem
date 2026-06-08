import * as XLSX from 'xlsx'
import {
  buildAserrioProduccionDetalleReport,
  formatAserrioReportPeriodo,
} from '@/lib/aserrio-produccion-detalle-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
import { formatDateCL } from '@/lib/date'

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'detalle_produccion_aserradero'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportAserrioProduccionDetalleExcel(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildAserrioProduccionDetalleReport(rows, fechaDesde, fechaHasta)
  const sheetRows: (string | number)[][] = [
    ['Período', formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta)],
    [],
    [
      'Fecha',
      'Turno',
      'Máquina',
      'Tipo salida',
      'Producto',
      'Medida',
      'Piezas',
      'm³',
      'Piezas/paq.',
      'Diferencia',
      'Motivo',
      'Código QR',
      'Etiqueta',
    ],
    ...report.filas.map((f) => [
      formatDateCL(f.fecha),
      f.turno,
      f.maquina,
      f.tipoSalida,
      f.producto,
      f.medida,
      f.piezas,
      f.mts3,
      f.piezasPorPaquete,
      f.diferencia,
      f.motivo,
      f.codigoQr,
      f.etiqueta,
    ]),
  ]
  if (report.filas.length > 0) {
    sheetRows.push([
      'Totales',
      '',
      '',
      '',
      '',
      '',
      report.totales.piezas,
      report.totales.mts3,
      '',
      '',
      '',
      '',
      `${report.totales.registros} registros`,
    ])
  }
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  XLSX.utils.book_append_sheet(wb, ws, 'Detalle producción')
  XLSX.writeFile(wb, buildFileName(fechaDesde, fechaHasta))
}
