import * as XLSX from 'xlsx'
import {
  buildRecepcionResumenMensualReport,
  type RecepcionResumenMensualReportData,
} from '@/lib/recepcion-resumen-mensual-report'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'

function reportToSheetRows(data: RecepcionResumenMensualReportData) {
  const out: Record<string, string | number>[] = data.filas.map((f) => ({
    Proveedor: f.proveedor,
    'Mts³ JAS': f.mts3Jas,
    'RUT proveedor': f.rut,
    'Diámetro medio (moda)': f.diametroModa,
  }))
  if (data.filas.length > 0) {
    out.push({
      Proveedor: 'Total mensual',
      'Mts³ JAS': data.totales.mts3Jas,
      'RUT proveedor': '',
      'Diámetro medio (moda)': data.totales.diametroModa,
    })
  }
  return out
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'resumen_recepcion_mensual'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  else if (fechaDesde) fileName += `_desde_${fechaDesde}`
  else if (fechaHasta) fileName += `_hasta_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportRecepcionResumenMensualExcel(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildRecepcionResumenMensualReport(rows, fechaDesde, fechaHasta)
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.json_to_sheet(reportToSheetRows(report))
  ws['!cols'] = [{ wch: 48 }, { wch: 14 }, { wch: 16 }, { wch: 18 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen mensual')
  XLSX.writeFile(wb, buildFileName(fechaDesde, fechaHasta))
}
