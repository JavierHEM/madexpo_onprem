import * as XLSX from 'xlsx'
import {
  buildRecepcionMensualReport,
  type RecepcionMensualReportData,
} from '@/lib/recepcion-mensual-report'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'

function reportToSheetRows(data: RecepcionMensualReportData) {
  const out: Record<string, string | number>[] = []
  for (const f of data.filas) {
    out.push({
      Proveedor: f.proveedor,
      Predio: f.predio,
      'RUT proveedor': f.rut,
      Cantidad: f.cantidad,
      'Mts³ JAS': f.mts3Jas,
      Media: f.media,
      'Diámetro medio (moda)': f.diametroModa,
      'Tipo madera': f.tipoMadera,
      'Largo trozo': f.largoTrozo,
    })
  }
  if (data.filas.length > 0) {
    out.push({
      Proveedor: 'Total mensual',
      Predio: '',
      'RUT proveedor': '',
      Cantidad: data.totales.cantidad,
      'Mts³ JAS': data.totales.mts3Jas,
      Media: data.totales.media,
      'Diámetro medio (moda)': '',
      'Tipo madera': '',
      'Largo trozo': '',
    })
  }
  return out
}

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'recepcion_mensual_proveedores'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  else if (fechaDesde) fileName += `_desde_${fechaDesde}`
  else if (fechaHasta) fileName += `_hasta_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportRecepcionMensualExcel(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string,
  largoNominal: number
): void {
  const report = buildRecepcionMensualReport(rows, fechaDesde, fechaHasta, largoNominal)
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.json_to_sheet(reportToSheetRows(report))
  ws['!cols'] = [
    { wch: 36 },
    { wch: 24 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 18 },
    { wch: 14 },
    { wch: 12 },
  ]
  XLSX.utils.book_append_sheet(wb, ws, 'Mensual proveedores')
  XLSX.writeFile(wb, buildFileName(fechaDesde, fechaHasta))
}
