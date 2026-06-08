import * as XLSX from 'xlsx'
import {
  buildTiemposMuertosReport,
  formatTiempoMuertoInicio,
  formatTiemposMuertosPeriodo,
} from '@/lib/tiempos-muertos-report'
import type { TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'tiempos_muertos_aserradero'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportTiemposMuertosExcel(
  rows: TiempoMuertoReportRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const report = buildTiemposMuertosReport(rows, fechaDesde, fechaHasta)
  const sheetRows: (string | number)[][] = [
    ['Período', formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta)],
    [],
    ['Resumen por máquina'],
    ['Máquina', 'Paradas', 'Duración (h)', 'm³ perdidos'],
    ...report.resumenMaquinas.map((r) => [
      r.maquina,
      r.paradas,
      r.duracionHoras,
      r.m3Perdidos,
    ]),
    [],
    ['Detalle'],
    [
      'Inicio',
      'Fin',
      'Duración (h)',
      'Máquina',
      'm²/h ref.',
      'm³ perdidos',
      'Motivo',
      'Observaciones',
    ],
    ...report.filas.map((f) => [
      formatTiempoMuertoInicio(f.fechaInicio),
      f.fechaFin === '—' ? '—' : formatTiempoMuertoInicio(String(f.fechaFin)),
      f.duracionHoras,
      f.maquina,
      f.m2PorHora,
      f.m3Perdidos,
      f.motivo,
      f.observaciones,
    ]),
  ]
  if (report.filas.length > 0) {
    sheetRows.push([
      'Totales',
      '',
      report.totales.duracionHoras,
      '',
      '',
      report.totales.m3Perdidos,
      `${report.totales.paradas} paradas`,
      '',
    ])
  }
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  XLSX.utils.book_append_sheet(wb, ws, 'Tiempos muertos')
  XLSX.writeFile(wb, buildFileName(fechaDesde, fechaHasta))
}
