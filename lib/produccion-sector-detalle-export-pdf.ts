import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildProduccionSectorDetalleReport,
  formatProduccionSectorDateRange,
  formatProduccionSectorPeriodo,
  labelSectorFiltro,
} from '@/lib/produccion-sector-detalle-report'
import type { MaquinaSector } from '@/lib/maquina-sectores'
import type { ProduccionSectorReportRow } from '@/lib/server/produccion-sector-report-data'
import { formatDateCL, getLocalDateISO } from '@/lib/date'

function round3(n: number) {
  return Math.round(n * 1000) / 1000
}

function fmtNum(n: number) {
  return round3(n).toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
}

function buildFileName(sector: MaquinaSector | null, fechaDesde: string, fechaHasta: string) {
  const slug = (sector ?? 'todos').replace(/\s+/g, '_').toLowerCase()
  let fileName = `detalle_produccion_${slug}`
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function exportProduccionSectorDetallePdf(
  rows: ProduccionSectorReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  sector?: MaquinaSector | null
): void {
  const report = buildProduccionSectorDetalleReport(rows, fechaDesde, fechaHasta, sector)
  const showSector = !report.sectorFiltro
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 10
  let y = 14

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Detalle de producción por sector', margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('MADEXPO — SIGO On-Prem', margin, y)
  y += 4
  doc.text(formatProduccionSectorDateRange(report.fechaDesde, report.fechaHasta), margin, y)
  y += 4
  doc.text(formatProduccionSectorPeriodo(report.fechaDesde, report.fechaHasta, report.sectorFiltro), margin, y)
  y += 4
  doc.text(`Sector: ${labelSectorFiltro(report.sectorFiltro)}`, margin, y)
  y += 4
  doc.text(`Fecha emisión: ${formatDateCL(getLocalDateISO())}`, margin, y)

  const head = [
    ...(showSector ? ['Sector'] : []),
    'Fecha',
    'Turno',
    'Máquina',
    'Producto',
    'Piezas',
    'm³',
    'QR',
  ]

  const body: (string | number)[][] = report.filas.map((f) => {
    const row: (string | number)[] = []
    if (showSector) row.push(f.sector)
    row.push(
      formatDateCL(f.fecha),
      f.turno ?? '—',
      f.maquina ?? '—',
      f.producto ?? '—',
      String(f.piezas),
      fmtNum(f.mts3),
      f.codigoQr ?? '—'
    )
    return row
  })

  if (report.filas.length > 0) {
    const total: (string | number)[] = []
    if (showSector) total.push('Totales')
    else total.push('Totales')
    total.push('', '', '', '', String(report.totales.piezas), fmtNum(report.totales.mts3), `${report.totales.registros} reg.`)
    body.push(total)
  }

  autoTable(doc, {
    startY: y + 5,
    head: [head],
    body,
    styles: { fontSize: 7, cellPadding: 1.5 },
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: 'bold' },
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (row && String(row[0]) === 'Totales') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: { left: margin, right: margin },
  })

  doc.save(buildFileName(sector ?? null, fechaDesde, fechaHasta))
}
