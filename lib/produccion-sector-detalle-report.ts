import { formatDateCL } from '@/lib/date'
import {
  MAQUINA_SECTORES,
  type MaquinaSector,
} from '@/lib/maquina-sectores'
import type { ProduccionSectorReportRow } from '@/lib/server/produccion-sector-report-data'

export type ProduccionSectorDetalleReportData = {
  fechaDesde: string
  fechaHasta: string
  sectorFiltro: MaquinaSector | null
  filas: ProduccionSectorReportRow[]
  totales: {
    registros: number
    piezas: number
    mts3: number
  }
}

function normalizeDateInput(date: string): string {
  if (date.includes('T')) return date.split('T')[0]!
  return date.slice(0, 10)
}

export function buildProduccionSectorDetalleReport(
  rows: ProduccionSectorReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  sector?: MaquinaSector | null,
  /** Nombres de máquina; vacío = todas. Las filas solo traen el nombre del equipo. */
  maquinas: string[] = []
): ProduccionSectorDetalleReportData {
  const maquinasSet = new Set(maquinas)
  const filtered = rows
    .filter((r) => {
      if (sector && r.sector !== sector) return false
      if (maquinasSet.size > 0 && !(r.maquina && maquinasSet.has(r.maquina))) return false
      const d = normalizeDateInput(r.fecha)
      if (fechaDesde && d < fechaDesde) return false
      if (fechaHasta && d > fechaHasta) return false
      return true
    })
    .sort((a, b) => {
      const da = normalizeDateInput(a.fecha)
      const db = normalizeDateInput(b.fecha)
      if (da !== db) return da.localeCompare(db)
      const sa = a.sector.localeCompare(b.sector, 'es-CL')
      if (sa !== 0) return sa
      return (a.maquina ?? '').localeCompare(b.maquina ?? '', 'es-CL')
    })

  const totales = filtered.reduce(
    (acc, f) => ({
      registros: acc.registros + 1,
      piezas: acc.piezas + f.piezas,
      mts3: acc.mts3 + f.mts3,
    }),
    { registros: 0, piezas: 0, mts3: 0 }
  )

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  return {
    fechaDesde: fechaDesde || dates[0] || '',
    fechaHasta: fechaHasta || dates[dates.length - 1] || '',
    sectorFiltro: sector ?? null,
    filas: filtered,
    totales,
  }
}

export function formatProduccionSectorDateRange(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Fecha inicial: ${formatDateCL(desde)} — Fecha final: ${formatDateCL(hasta)}`
  }
  if (desde) return `Fecha inicial: ${formatDateCL(desde)}`
  if (hasta) return `Fecha final: ${formatDateCL(hasta)}`
  return 'Sin rango de fechas'
}

export function formatProduccionSectorPeriodo(
  desde: string,
  hasta: string,
  sector: MaquinaSector | null
): string {
  const sectorLabel = sector ?? 'Todos los sectores'
  if (desde && hasta) {
    return `Producción ${sectorLabel} del ${formatDateCL(desde)} al ${formatDateCL(hasta)}`
  }
  return `Producción — ${sectorLabel}`
}

export function labelSectorFiltro(sector: MaquinaSector | null): string {
  return sector ?? 'Todos los sectores'
}

export { MAQUINA_SECTORES }

export function labelMaquinasFiltro(maquinas: string[]): string {
  return maquinas.length === 0 ? 'todas' : maquinas.join(', ')
}
