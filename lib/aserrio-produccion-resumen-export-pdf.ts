import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildAserrioResumenMaquinaReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
  labelMaquinaFiltro,
} from '@/lib/aserrio-produccion-resumen-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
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

function buildFileName(fechaDesde: string, fechaHasta: string) {
  let fileName = 'resumen_produccion_maquina'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function construirAserrioResumenMaquinaPdf(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  maquinaId: string | null | undefined,
  maquinaNombre: string | null | undefined,
  logo: string | null
): jsPDF {
  const report = buildAserrioResumenMaquinaReport(
    rows,
    fechaDesde,
    fechaHasta,
    maquinaId,
    maquinaNombre
  )
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 14
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Resumen de producción por máquina',
    lineasExtra: [
      'Aserradero',
      formatAserrioReportDateRange(report.fechaDesde, report.fechaHasta),
      formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta),
      `Máquina: ${labelMaquinaFiltro(report.maquinaFiltro)}`,
    ],
    margin,
  })

  const body: (string | number)[][] = report.filas.map((f) => [
    f.maquina,
    f.codigo,
    String(f.registros),
    String(f.totalPiezas),
    fmtNum(f.totalMts3),
    String(f.paquetes),
  ])
  if (report.filas.length > 0) {
    body.push([
      'Totales',
      '',
      String(report.totales.registros),
      String(report.totales.totalPiezas),
      fmtNum(report.totales.totalMts3),
      String(report.totales.paquetes),
    ])
  }

  autoTable(doc, {
    startY: y,
    head: [['Máquina', 'Código', 'Registros', 'Total piezas', 'Total m³', 'Paquetes']],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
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

export async function exportAserrioResumenMaquinaPdf(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  maquinaId?: string | null,
  maquinaNombre?: string | null
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirAserrioResumenMaquinaPdf(rows, fechaDesde, fechaHasta, maquinaId, maquinaNombre, logo).save(
    buildFileName(fechaDesde, fechaHasta)
  )
}
