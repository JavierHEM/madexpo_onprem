import { formatDateCL } from '@/lib/date'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'

export type RecepcionMensualProveedorRow = {
  proveedor: string
  predio: string
  rut: string
  cantidad: number
  mts3Jas: number
  media: number
  diametroModa: string
  tipoMadera: string
  largoTrozo: string
}

export type RecepcionMensualReportData = {
  fechaDesde: string
  fechaHasta: string
  largoNominal: number
  filas: RecepcionMensualProveedorRow[]
  totales: {
    cantidad: number
    mts3Jas: number
    media: number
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

function fmtLargoTrozo(largoNominal: number): string {
  return `${largoNominal.toFixed(2).replace('.', ',')} Mts`
}

function proveedorNombre(row: RecepcionMensualSourceRow): string {
  return row.proveedor?.nombre ?? 'Sin proveedor'
}

function predioNombre(row: RecepcionMensualSourceRow): string {
  return row.predio?.nombre?.trim() || '—'
}

function groupKey(row: RecepcionMensualSourceRow): string {
  const prov = row.proveedor?.nombre ?? 'sin-proveedor'
  const pred = row.predio?.nombre ?? 'sin-predio'
  return `${prov}::${pred}`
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

function modaTipoMadera(byTipo: Map<string, number>): string {
  let best = '—'
  let bestCount = 0
  for (const [tipo, count] of Array.from(byTipo.entries())) {
    if (count > bestCount) {
      bestCount = count
      best = tipo
    }
  }
  return best
}

/** Agrega recepciones por proveedor + predio en el rango indicado. */
export function buildRecepcionMensualReport(
  rows: RecepcionMensualSourceRow[],
  fechaDesde: string,
  fechaHasta: string,
  largoNominal: number
): RecepcionMensualReportData {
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
      predio: string
      rut: string
      cantidad: number
      mts3Jas: number
      byMedida: Map<string, number>
      byTipo: Map<string, number>
    }
  >()

  for (const recepcion of filtered) {
    const key = groupKey(recepcion)
    if (!groups.has(key)) {
      groups.set(key, {
        proveedor: proveedorNombre(recepcion),
        predio: predioNombre(recepcion),
        rut: recepcion.proveedorRut ?? '—',
        cantidad: 0,
        mts3Jas: 0,
        byMedida: new Map(),
        byTipo: new Map(),
      })
    }
    const group = groups.get(key)!
    const tipo = recepcion.tipoMadera?.trim() || '—'
    group.byTipo.set(tipo, (group.byTipo.get(tipo) ?? 0) + 1)

    for (const detalle of recepcion.detalles) {
      const cant = detalle.cantidad || 0
      const mts3 = parseFloat(detalle.mts3) || 0
      if (cant <= 0 && mts3 <= 0) continue
      group.cantidad += cant
      group.mts3Jas += mts3
      const medida = detalle.medida || '—'
      group.byMedida.set(medida, (group.byMedida.get(medida) ?? 0) + cant)
    }
  }

  const filas: RecepcionMensualProveedorRow[] = Array.from(groups.values())
    .map((g) => ({
      proveedor: g.proveedor,
      predio: g.predio,
      rut: g.rut,
      cantidad: g.cantidad,
      mts3Jas: g.mts3Jas,
      media: g.cantidad > 0 ? g.mts3Jas / g.cantidad : 0,
      diametroModa: modaDiametro(g.byMedida),
      tipoMadera: modaTipoMadera(g.byTipo),
      largoTrozo: fmtLargoTrozo(largoNominal),
    }))
    .sort((a, b) => {
      const byProv = a.proveedor.localeCompare(b.proveedor, 'es-CL')
      if (byProv !== 0) return byProv
      return a.predio.localeCompare(b.predio, 'es-CL')
    })

  const totales = filas.reduce(
    (acc, f) => ({
      cantidad: acc.cantidad + f.cantidad,
      mts3Jas: acc.mts3Jas + f.mts3Jas,
      media: 0,
    }),
    { cantidad: 0, mts3Jas: 0, media: 0 }
  )
  totales.media = totales.cantidad > 0 ? totales.mts3Jas / totales.cantidad : 0

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  const desde = fechaDesde || dates[0] || ''
  const hasta = fechaHasta || dates[dates.length - 1] || ''

  return {
    fechaDesde: desde,
    fechaHasta: hasta,
    largoNominal,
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
