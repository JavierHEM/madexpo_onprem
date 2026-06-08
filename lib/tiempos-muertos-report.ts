import { formatDateCL, formatDateTimeCL } from '@/lib/date'
import type { TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'

export type TiempoMuertoDetalleRow = {
  fechaInicio: string
  fechaFin: string
  duracionHoras: number
  maquina: string
  m2PorHora: number
  m3Perdidos: number
  motivo: string
  observaciones: string
}

export type TiempoMuertoResumenMaquinaRow = {
  maquina: string
  paradas: number
  duracionHoras: number
  m3Perdidos: number
}

export type TiemposMuertosReportData = {
  fechaDesde: string
  fechaHasta: string
  filas: TiempoMuertoDetalleRow[]
  resumenMaquinas: TiempoMuertoResumenMaquinaRow[]
  totales: {
    paradas: number
    duracionHoras: number
    m3Perdidos: number
  }
}

function normalizeDateInput(date: string): string {
  if (date.includes('T')) return date.split('T')[0]!
  return date.slice(0, 10)
}

export function duracionHoras(inicio: string, fin: string | null): number {
  if (!fin) return 0
  const ms = new Date(fin).getTime() - new Date(inicio).getTime()
  if (ms <= 0) return 0
  return Math.round((ms / (1000 * 60 * 60)) * 100) / 100
}

export function buildTiemposMuertosReport(
  rows: TiempoMuertoReportRow[],
  fechaDesde: string,
  fechaHasta: string
): TiemposMuertosReportData {
  const filtered = rows
    .filter((r) => {
      const d = normalizeDateInput(r.fechaInicio)
      if (fechaDesde && d < fechaDesde) return false
      if (fechaHasta && d > fechaHasta) return false
      return true
    })
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio))

  const filas: TiempoMuertoDetalleRow[] = filtered.map((r) => ({
    fechaInicio: r.fechaInicio,
    fechaFin: r.fechaFin ?? '—',
    duracionHoras: duracionHoras(r.fechaInicio, r.fechaFin),
    maquina: r.maquinaNombre ?? '—',
    m2PorHora: r.produccionM2PorHora,
    m3Perdidos: r.m3Perdidos,
    motivo: r.motivo ?? '—',
    observaciones: r.observaciones ?? '—',
  }))

  const byMaquina = new Map<
    string,
    { maquina: string; paradas: number; duracionHoras: number; m3Perdidos: number }
  >()

  for (const f of filas) {
    const key = f.maquina
    if (!byMaquina.has(key)) {
      byMaquina.set(key, { maquina: f.maquina, paradas: 0, duracionHoras: 0, m3Perdidos: 0 })
    }
    const g = byMaquina.get(key)!
    g.paradas += 1
    g.duracionHoras += f.duracionHoras
    g.m3Perdidos += f.m3Perdidos
  }

  const resumenMaquinas = Array.from(byMaquina.values()).sort((a, b) =>
    a.maquina.localeCompare(b.maquina, 'es-CL')
  )

  const totales = filas.reduce(
    (acc, f) => ({
      paradas: acc.paradas + 1,
      duracionHoras: acc.duracionHoras + f.duracionHoras,
      m3Perdidos: acc.m3Perdidos + f.m3Perdidos,
    }),
    { paradas: 0, duracionHoras: 0, m3Perdidos: 0 }
  )
  totales.duracionHoras = Math.round(totales.duracionHoras * 100) / 100

  const dates = filtered.map((r) => normalizeDateInput(r.fechaInicio)).sort()
  return {
    fechaDesde: fechaDesde || dates[0] || '',
    fechaHasta: fechaHasta || dates[dates.length - 1] || '',
    filas,
    resumenMaquinas,
    totales,
  }
}

export function formatTiemposMuertosDateRange(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Fecha inicial: ${formatDateCL(desde)} — Fecha final: ${formatDateCL(hasta)}`
  }
  if (desde) return `Fecha inicial: ${formatDateCL(desde)}`
  if (hasta) return `Fecha final: ${formatDateCL(hasta)}`
  return 'Sin rango de fechas'
}

export function formatTiemposMuertosPeriodo(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Tiempos muertos aserradero del ${formatDateCL(desde)} al ${formatDateCL(hasta)}`
  }
  if (desde) return `Tiempos muertos aserradero desde ${formatDateCL(desde)}`
  if (hasta) return `Tiempos muertos aserradero hasta ${formatDateCL(hasta)}`
  return 'Tiempos muertos aserradero — sin rango de fechas'
}

export function formatTiempoMuertoInicio(iso: string): string {
  if (iso === '—') return '—'
  return formatDateTimeCL(iso)
}
