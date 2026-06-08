import { labelTurnoAserraderoProduccion } from '@/lib/format'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
import {
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
} from '@/lib/aserrio-produccion-resumen-report'

export type AserrioProduccionDetalleRow = {
  fecha: string
  turno: string
  maquina: string
  tipoSalida: string
  producto: string
  medida: string
  piezas: number
  mts3: number
  piezasPorPaquete: string
  diferencia: string
  motivo: string
  codigoQr: string
  etiqueta: string
}

export type AserrioProduccionDetalleReportData = {
  fechaDesde: string
  fechaHasta: string
  filas: AserrioProduccionDetalleRow[]
  totales: {
    piezas: number
    mts3: number
    registros: number
  }
}

function normalizeDateInput(date: string): string {
  if (date.includes('T')) return date.split('T')[0]!
  return date.slice(0, 10)
}

export function buildAserrioProduccionDetalleReport(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string
): AserrioProduccionDetalleReportData {
  const filtered = rows
    .filter((r) => {
      const d = normalizeDateInput(r.fecha)
      if (fechaDesde && d < fechaDesde) return false
      if (fechaHasta && d > fechaHasta) return false
      return true
    })
    .sort((a, b) => {
      const da = normalizeDateInput(a.fecha)
      const db = normalizeDateInput(b.fecha)
      if (da !== db) return da.localeCompare(db)
      return (a.maquinaNombre ?? '').localeCompare(b.maquinaNombre ?? '', 'es-CL')
    })

  const filas: AserrioProduccionDetalleRow[] = filtered.map((r) => ({
    fecha: normalizeDateInput(r.fecha),
    turno: labelTurnoAserraderoProduccion(r.turno),
    maquina: r.maquinaNombre ?? '—',
    tipoSalida: r.tipoSalida ?? '—',
    producto: r.productoNombre ?? '—',
    medida: r.productoMedida ?? '—',
    piezas: r.totalPiezas,
    mts3: r.mts3,
    piezasPorPaquete: r.piezasPorPaquete != null ? String(r.piezasPorPaquete) : '—',
    diferencia: r.diferencia != null ? String(r.diferencia) : '—',
    motivo: r.motivoProduccion ?? '—',
    codigoQr: r.codigoQr ?? '—',
    etiqueta: r.etiqueta ?? '—',
  }))

  const totales = filas.reduce(
    (acc, f) => ({
      piezas: acc.piezas + f.piezas,
      mts3: acc.mts3 + f.mts3,
      registros: acc.registros + 1,
    }),
    { piezas: 0, mts3: 0, registros: 0 }
  )

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  return {
    fechaDesde: fechaDesde || dates[0] || '',
    fechaHasta: fechaHasta || dates[dates.length - 1] || '',
    filas,
    totales,
  }
}

export { formatAserrioReportDateRange, formatAserrioReportPeriodo }
