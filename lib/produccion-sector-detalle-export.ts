import * as XLSX from 'xlsx'
import {
  buildProduccionSectorDetalleReport,
  formatProduccionSectorPeriodo,
  labelMaquinasFiltro,
  labelSectorFiltro,
} from '@/lib/produccion-sector-detalle-report'
import type { MaquinaSector } from '@/lib/maquina-sectores'
import type { ProduccionSectorReportRow } from '@/lib/server/produccion-sector-report-data'
import { formatDateCL } from '@/lib/date'

function buildFileName(sector: MaquinaSector | null, fechaDesde: string, fechaHasta: string) {
  const slug = (sector ?? 'todos').replace(/\s+/g, '_').toLowerCase()
  let fileName = `detalle_produccion_${slug}`
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.xlsx`
}

export function exportProduccionSectorDetalleExcel(
  rows: ProduccionSectorReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  sector?: MaquinaSector | null,
  maquinas: string[] = []
): void {
  const report = buildProduccionSectorDetalleReport(rows, fechaDesde, fechaHasta, sector, maquinas)
  const showSector = !report.sectorFiltro

  const headers = [
    ...(showSector ? ['Sector'] : []),
    'Fecha',
    'Turno',
    'Máquina',
    'Producto',
    'Medida',
    'Piezas',
    'm³',
    'Referencia',
    'Código QR',
    'Etiqueta',
    'Estado',
  ]

  const sheetRows: (string | number)[][] = [
    ['Período', formatProduccionSectorPeriodo(report.fechaDesde, report.fechaHasta, report.sectorFiltro)],
    ['Sector', labelSectorFiltro(report.sectorFiltro)],
    ['Máquinas', labelMaquinasFiltro(maquinas)],
    [],
    headers,
    ...report.filas.map((f) => {
      const row: (string | number)[] = []
      if (showSector) row.push(f.sector)
      row.push(
        formatDateCL(f.fecha),
        f.turno ?? '—',
        f.maquina ?? '—',
        f.producto ?? '—',
        f.medida ?? '—',
        f.piezas,
        f.mts3,
        f.referencia ?? '—',
        f.codigoQr ?? '—',
        f.etiqueta ?? '—',
        f.estado ?? '—'
      )
      return row
    }),
  ]

  if (report.filas.length > 0) {
    const totalRow: (string | number)[] = []
    if (showSector) totalRow.push('Totales')
    else totalRow.push('Totales')
    totalRow.push('', '', '', '', '', report.totales.piezas, report.totales.mts3, '', '', '', `${report.totales.registros} reg.`)
    sheetRows.push(totalRow)
  }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheetRows), 'Detalle sector')
  XLSX.writeFile(wb, buildFileName(sector ?? null, fechaDesde, fechaHasta))
}
