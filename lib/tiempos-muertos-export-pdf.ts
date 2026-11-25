import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildTiemposMuertosReport,
  formatTiempoMuertoInicio,
  formatTiemposMuertosDateRange,
  formatTiemposMuertosPeriodo,
} from '@/lib/tiempos-muertos-report'
import type { TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'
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
  let fileName = 'tiempos_muertos_aserradero'
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  return `${fileName}.pdf`
}

export function construirTiemposMuertosPdf(
  rows: TiempoMuertoReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  logo: string | null
): jsPDF {
  const report = buildTiemposMuertosReport(rows, fechaDesde, fechaHasta)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 12
  let y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Reporte de tiempos muertos — Aserradero',
    lineasExtra: [
      formatTiemposMuertosDateRange(report.fechaDesde, report.fechaHasta),
      formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta),
    ],
    margin,
  })

  if (report.resumenMaquinas.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('Resumen por máquina', margin, y)
    const resumenBody = report.resumenMaquinas.map((r) => [
      r.maquina,
      String(r.paradas),
      fmtNum(r.duracionHoras),
      fmtNum(r.m3Perdidos),
    ])
    autoTable(doc, {
      startY: y + 3,
      head: [['Máquina', 'Paradas', 'Duración (h)', 'm³ perdidos']],
      body: resumenBody,
      styles: { fontSize: 7, cellPadding: 1.5 },
      ...estiloTablaEmpresa(),
      margin: margenTablaEmpresa(margin),
    })
    y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20
  }

  const body: (string | number)[][] = report.filas.map((f) => [
    formatTiempoMuertoInicio(f.fechaInicio),
    f.fechaFin === '—' ? '—' : formatTiempoMuertoInicio(String(f.fechaFin)),
    fmtNum(f.duracionHoras),
    f.maquina,
    fmtNum(f.m2PorHora),
    fmtNum(f.m3Perdidos),
    f.motivo,
  ])
  if (report.filas.length > 0) {
    body.push([
      'Totales',
      '',
      fmtNum(report.totales.duracionHoras),
      '',
      '',
      fmtNum(report.totales.m3Perdidos),
      `${report.totales.paradas} paradas`,
    ])
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('Detalle', margin, y + 8)

  autoTable(doc, {
    startY: y + 11,
    head: [['Inicio', 'Fin', 'Duración (h)', 'Máquina', 'm²/h', 'm³ perd.', 'Motivo']],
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

export async function exportTiemposMuertosPdf(
  rows: TiempoMuertoReportRow[],
  fechaDesde: string,
  fechaHasta: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirTiemposMuertosPdf(rows, fechaDesde, fechaHasta, logo).save(
    buildFileName(fechaDesde, fechaHasta)
  )
}
