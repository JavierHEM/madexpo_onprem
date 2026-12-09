import * as XLSX from 'xlsx'
import {
  buildTiemposMuertosReport,
  formatTiempoMuertoInicio,
  formatTiemposMuertosPeriodo,
  sufijoArchivoTiemposMuertos,
  type TiemposMuertosFiltros,
} from '@/lib/tiempos-muertos-report'
import type { TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'

function buildFileName(filtros: TiemposMuertosFiltros) {
  let fileName = `tiempos_muertos_${sufijoArchivoTiemposMuertos(filtros.sector)}`
  if (filtros.fechaDesde && filtros.fechaHasta) fileName += `_${filtros.fechaDesde}_${filtros.fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportTiemposMuertosExcel(
  rows: TiempoMuertoReportRow[],
  filtros: TiemposMuertosFiltros,
  filtrosTexto: string
): void {
  const report = buildTiemposMuertosReport(rows, filtros)
  const sheetRows: (string | number)[][] = [
    ['Período', formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta)],
    ['Filtros', filtrosTexto],
    [],
    ['Resumen por máquina'],
    ['Sector', 'Máquina', 'Paradas', 'Duración (h)', 'm³ perdidos'],
    ...report.resumenMaquinas.map((r) => [
      r.sector,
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
      'Sector',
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
      f.sector,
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
      '',
      report.totales.m3Perdidos,
      `${report.totales.paradas} ${report.totales.paradas === 1 ? 'parada' : 'paradas'}`,
      '',
    ])
  }
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  XLSX.utils.book_append_sheet(wb, ws, 'Tiempos muertos')
  XLSX.writeFile(wb, buildFileName(filtros))
}
