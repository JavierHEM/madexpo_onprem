import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildTiemposMuertosReport,
  formatTiempoMuertoInicio,
  formatTiemposMuertosDateRange,
  formatTiemposMuertosPeriodo,
  sufijoArchivoTiemposMuertos,
  type TiemposMuertosFiltros,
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

function buildFileName(filtros: TiemposMuertosFiltros) {
  let fileName = `tiempos_muertos_${sufijoArchivoTiemposMuertos(filtros.sector)}`
  if (filtros.fechaDesde && filtros.fechaHasta) fileName += `_${filtros.fechaDesde}_${filtros.fechaHasta}`
  return `${fileName}.pdf`
}

export function construirTiemposMuertosPdf(
  rows: TiempoMuertoReportRow[],
  filtros: TiemposMuertosFiltros,
  filtrosTexto: string,
  logo: string | null
): jsPDF {
  const report = buildTiemposMuertosReport(rows, filtros)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 12
  let y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: filtros.sector ? `Reporte de tiempos muertos — ${filtros.sector}` : 'Reporte de tiempos muertos',
    lineasExtra: [
      formatTiemposMuertosDateRange(report.fechaDesde, report.fechaHasta),
      formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta),
      filtrosTexto,
    ],
    margin,
  })

  if (report.resumenMaquinas.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('Resumen por máquina', margin, y)
    const resumenBody = report.resumenMaquinas.map((r) => [
      r.sector,
      r.maquina,
      String(r.paradas),
      fmtNum(r.duracionHoras),
      fmtNum(r.m3Perdidos),
    ])
    autoTable(doc, {
      startY: y + 3,
      head: [['Sector', 'Máquina', 'Paradas', 'Duración (h)', 'm³ perdidos']],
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
    f.sector,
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
      '',
      fmtNum(report.totales.m3Perdidos),
      `${report.totales.paradas} ${report.totales.paradas === 1 ? 'parada' : 'paradas'}`,
    ])
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('Detalle', margin, y + 8)

  autoTable(doc, {
    startY: y + 11,
    head: [['Inicio', 'Fin', 'Duración (h)', 'Sector', 'Máquina', 'm³/h', 'm³ perd.', 'Motivo']],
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
  filtros: TiemposMuertosFiltros,
  filtrosTexto: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirTiemposMuertosPdf(rows, filtros, filtrosTexto, logo).save(buildFileName(filtros))
}
