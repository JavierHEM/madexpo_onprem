import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildProduccionSectorDetalleReport,
  formatProduccionSectorDateRange,
  formatProduccionSectorPeriodo,
  labelMaquinasFiltro,
  labelSectorFiltro,
} from '@/lib/produccion-sector-detalle-report'
import type { MaquinaSector } from '@/lib/maquina-sectores'
import type { ProduccionSectorReportRow } from '@/lib/server/produccion-sector-report-data'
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

function buildFileName(sector: MaquinaSector | null, fechaDesde: string, fechaHasta: string) {
  const slug = (sector ?? 'todos').replace(/\s+/g, '_').toLowerCase()
  let fileName = `detalle_produccion_${slug}`
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function construirProduccionSectorDetallePdf(
  rows: ProduccionSectorReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  sector: MaquinaSector | null | undefined,
  logo: string | null,
  maquinas: string[] = []
): jsPDF {
  const report = buildProduccionSectorDetalleReport(rows, fechaDesde, fechaHasta, sector, maquinas)
  const showSector = !report.sectorFiltro
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 10
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Detalle de producción por sector',
    lineasExtra: [
      formatProduccionSectorDateRange(report.fechaDesde, report.fechaHasta),
      formatProduccionSectorPeriodo(report.fechaDesde, report.fechaHasta, report.sectorFiltro),
      `Sector: ${labelSectorFiltro(report.sectorFiltro)} · Máquinas: ${labelMaquinasFiltro(maquinas)}`,
    ],
    margin,
  })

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
    startY: y,
    head: [head],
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

export async function exportProduccionSectorDetallePdf(
  rows: ProduccionSectorReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  sector?: MaquinaSector | null,
  maquinas: string[] = []
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirProduccionSectorDetallePdf(rows, fechaDesde, fechaHasta, sector, logo, maquinas).save(
    buildFileName(sector ?? null, fechaDesde, fechaHasta)
  )
}
