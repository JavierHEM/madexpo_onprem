import { formatDateCL } from '@/lib/date'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'

export type RecepcionResumenMensualRow = {
  proveedor: string
  rut: string
  mts3Jas: number
  diametroModa: string
}

export type RecepcionResumenMensualReportData = {
  fechaDesde: string
  fechaHasta: string
  filas: RecepcionResumenMensualRow[]
  totales: {
    mts3Jas: number
    diametroModa: string
  }
}

function normalizeDateInput(date: string): string {
  if (date.includes('T')) return date.split('T')[0]!
  return date.slice(0, 10)
}

function parseMedidaNum(medida: string): number {
  return parseFloat(String(medida).replace(/[^\d.,]/g, '').replace(',', '.')) || 0
}

function fmtDiametro(medida: string): string {
  const n = parseMedidaNum(medida)
  if (!n) return '—'
  return Number.isInteger(n) ? String(n) : String(n)
}

function groupKey(row: RecepcionMensualSourceRow): string {
  const rut = row.proveedorRut?.trim()
  if (rut) return `rut:${rut}`
  return `nom:${row.proveedor?.nombre ?? 'sin-proveedor'}`
}

function modaDiametro(byMedida: Map<string, number>): string {
  let bestMedida = '—'
  let bestCant = 0
  for (const [medida, cant] of Array.from(byMedida.entries())) {
    if (cant > bestCant) {
      bestCant = cant
      bestMedida = medida
    }
  }
  return fmtDiametro(bestMedida)
}

/** Resumen mensual por proveedor: nombre, RUT, Mts³ JAS y diámetro moda. */
export function buildRecepcionResumenMensualReport(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string
): RecepcionResumenMensualReportData {
  const filtered = rows.filter((r) => {
    const d = normalizeDateInput(r.fecha)
    if (fechaDesde && d < fechaDesde) return false
    if (fechaHasta && d > fechaHasta) return false
    return true
  })

  const groups = new Map<
    string,
    {
      proveedor: string
      rut: string
      mts3Jas: number
      byMedida: Map<string, number>
    }
  >()

  const globalByMedida = new Map<string, number>()

  for (const recepcion of filtered) {
    const key = groupKey(recepcion)
    if (!groups.has(key)) {
      groups.set(key, {
        proveedor: recepcion.proveedor?.nombre ?? 'Sin proveedor',
        rut: recepcion.proveedorRut ?? '—',
        mts3Jas: 0,
        byMedida: new Map(),
      })
    }
    const group = groups.get(key)!

    for (const detalle of recepcion.detalles) {
      const cant = detalle.cantidad || 0
      const mts3 = parseFloat(detalle.mts3) || 0
      if (cant <= 0 && mts3 <= 0) continue
      group.mts3Jas += mts3
      const medida = detalle.medida || '—'
      if (cant > 0) {
        group.byMedida.set(medida, (group.byMedida.get(medida) ?? 0) + cant)
        globalByMedida.set(medida, (globalByMedida.get(medida) ?? 0) + cant)
      }
    }
  }

  const filas: RecepcionResumenMensualRow[] = Array.from(groups.values())
    .map((g) => ({
      proveedor: g.proveedor,
      rut: g.rut,
      mts3Jas: g.mts3Jas,
      diametroModa: modaDiametro(g.byMedida),
    }))
    .sort((a, b) => a.proveedor.localeCompare(b.proveedor, 'es-CL'))

  const totales = filas.reduce(
    (acc, f) => ({ mts3Jas: acc.mts3Jas + f.mts3Jas, diametroModa: '—' }),
    { mts3Jas: 0, diametroModa: '—' }
  )
  totales.diametroModa = modaDiametro(globalByMedida)

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  const desde = fechaDesde || dates[0] || ''
  const hasta = fechaHasta || dates[dates.length - 1] || ''

  return {
    fechaDesde: desde,
    fechaHasta: hasta,
    filas,
    totales,
  }
}

export function formatRecepcionMensualDateRange(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Fecha inicial: ${formatDateCL(desde)} — Fecha final: ${formatDateCL(hasta)}`
  }
  if (desde) return `Fecha inicial: ${formatDateCL(desde)}`
  if (hasta) return `Fecha final: ${formatDateCL(hasta)}`
  return 'Sin rango de fechas'
}
