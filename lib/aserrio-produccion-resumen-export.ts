import * as XLSX from 'xlsx'
import {
  buildAserrioResumenMaquinaReport,
  formatAserrioReportPeriodo,
  labelMaquinaFiltro,
} from '@/lib/aserrio-produccion-resumen-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'resumen_produccion_maquina'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportAserrioResumenMaquinaExcel(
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
  const sheetRows: (string | number)[][] = [
    ['Período', formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta)],
    ['Máquina', labelMaquinaFiltro(report.maquinaFiltro)],
    [],
    ['Máquina', 'Código', 'Registros', 'Total piezas', 'Total m³', 'Paquetes'],
    ...report.filas.map((f) => [
      f.maquina,
      f.codigo,
      f.registros,
      f.totalPiezas,
      f.totalMts3,
      f.paquetes,
    ]),
  ]
  if (report.filas.length > 0) {
    sheetRows.push([
      'Totales',
      '',
      report.totales.registros,
      report.totales.totalPiezas,
      report.totales.totalMts3,
      report.totales.paquetes,
    ])
  }
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  ws['!cols'] = [{ wch: 28 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen máquina')
  XLSX.writeFile(wb, buildFileName(fechaDesde, fechaHasta))
}
