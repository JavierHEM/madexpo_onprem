import { formatDateCL } from '@/lib/date'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'

export type AserrioResumenMaquinaRow = {
  maquina: string
  codigo: string
  registros: number
  totalPiezas: number
  totalMts3: number
  paquetes: number
}

export type AserrioResumenMaquinaReportData = {
  fechaDesde: string
  fechaHasta: string
  maquinaFiltro: string | null
  filas: AserrioResumenMaquinaRow[]
  totales: {
    registros: number
    totalPiezas: number
    totalMts3: number
    paquetes: number
  }
}

function normalizeDateInput(date: string): string {
  if (date.includes('T')) return date.split('T')[0]!
  return date.slice(0, 10)
}

export function buildAserrioResumenMaquinaReport(
  rows: AserrioProduccionReportRow[],
  fechaDesde: string,
  fechaHasta: string,
  maquinaId?: string | null,
  maquinaNombre?: string | null
): AserrioResumenMaquinaReportData {
  const filtered = rows.filter((r) => {
    if (maquinaId && r.maquinaId !== maquinaId) return false
    const d = normalizeDateInput(r.fecha)
    if (fechaDesde && d < fechaDesde) return false
    if (fechaHasta && d > fechaHasta) return false
    return true
  })

  const maquinaFiltro = maquinaId
    ? (maquinaNombre ??
      filtered[0]?.maquinaNombre ??
      rows.find((r) => r.maquinaId === maquinaId)?.maquinaNombre ??
      null)
    : null

  const groups = new Map<
    string,
    {
      maquina: string
      codigo: string
      registros: number
      totalPiezas: number
      totalMts3: number
      paquetes: number
    }
  >()

  for (const row of filtered) {
    const key = row.maquinaId ?? `sin-maquina-${row.maquinaNombre ?? '—'}`
    if (!groups.has(key)) {
      groups.set(key, {
        maquina: row.maquinaNombre ?? 'Sin máquina',
        codigo: row.maquinaCodigo ?? '—',
        registros: 0,
        totalPiezas: 0,
        totalMts3: 0,
        paquetes: 0,
      })
    }
    const g = groups.get(key)!
    g.registros += 1
    g.totalPiezas += row.totalPiezas
    g.totalMts3 += row.mts3
    if (row.tienePaquete) g.paquetes += 1
  }

  const filas: AserrioResumenMaquinaRow[] = Array.from(groups.values())
    .map((g) => ({ ...g }))
    .sort((a, b) => a.maquina.localeCompare(b.maquina, 'es-CL'))

  const totales = filas.reduce(
    (acc, f) => ({
      registros: acc.registros + f.registros,
      totalPiezas: acc.totalPiezas + f.totalPiezas,
      totalMts3: acc.totalMts3 + f.totalMts3,
      paquetes: acc.paquetes + f.paquetes,
    }),
    { registros: 0, totalPiezas: 0, totalMts3: 0, paquetes: 0 }
  )

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  return {
    fechaDesde: fechaDesde || dates[0] || '',
    fechaHasta: fechaHasta || dates[dates.length - 1] || '',
    maquinaFiltro,
    filas,
    totales,
  }
}

export function labelMaquinaFiltro(maquinaFiltro: string | null): string {
  return maquinaFiltro ?? 'Todas las máquinas'
}

export function formatAserrioReportDateRange(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Fecha inicial: ${formatDateCL(desde)} — Fecha final: ${formatDateCL(hasta)}`
  }
  if (desde) return `Fecha inicial: ${formatDateCL(desde)}`
  if (hasta) return `Fecha final: ${formatDateCL(hasta)}`
  return 'Sin rango de fechas'
}

export function formatAserrioReportPeriodo(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Producción aserradero del ${formatDateCL(desde)} al ${formatDateCL(hasta)}`
  }
  if (desde) return `Producción aserradero desde ${formatDateCL(desde)}`
  if (hasta) return `Producción aserradero hasta ${formatDateCL(hasta)}`
  return 'Producción aserradero — sin rango de fechas'
}
