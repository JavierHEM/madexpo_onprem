import { formatDateCL } from '@/lib/date'
import type { ProveedorReportOption } from '@/lib/server/recepciones-report-data'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'

export type RecepcionDetalleProveedorRow = {
  numeroDocumento: string
  fecha: string
  predio: string
  cantidadTrozos: number
  mts3Jas: number
  media: number
  diametroModa: string
}

export type RecepcionDetalleProveedorReportData = {
  proveedor: ProveedorReportOption
  fechaDesde: string
  fechaHasta: string
  filas: RecepcionDetalleProveedorRow[]
  totales: {
    cantidadTrozos: number
    mts3Jas: number
    media: number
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

function buildDetalleRow(recepcion: RecepcionMensualSourceRow): RecepcionDetalleProveedorRow {
  let cantidadTrozos = 0
  let mts3Jas = 0
  const byMedida = new Map<string, number>()

  for (const detalle of recepcion.detalles) {
    const cant = detalle.cantidad || 0
    const mts3 = parseFloat(detalle.mts3) || 0
    cantidadTrozos += cant
    mts3Jas += mts3
    if (cant > 0) {
      const medida = detalle.medida || '—'
      byMedida.set(medida, (byMedida.get(medida) ?? 0) + cant)
    }
  }

  return {
    numeroDocumento: recepcion.numeroGuia,
    fecha: normalizeDateInput(recepcion.fecha),
    predio: recepcion.predio?.nombre?.trim() || '—',
    cantidadTrozos,
    mts3Jas,
    media: cantidadTrozos > 0 ? mts3Jas / cantidadTrozos : 0,
    diametroModa: modaDiametro(byMedida),
  }
}

/** Detalle de recepciones por proveedor seleccionado (una fila por guía). */
export function buildRecepcionDetalleProveedorReport(
  rows: RecepcionMensualSourceRow[],
  proveedor: ProveedorReportOption,
  fechaDesde: string,
  fechaHasta: string
): RecepcionDetalleProveedorReportData {
  const filtered = rows
    .filter((r) => r.proveedorId === proveedor.id)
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
      return a.numeroGuia.localeCompare(b.numeroGuia, 'es-CL', { numeric: true })
    })

  const filas = filtered.map(buildDetalleRow)

  const globalByMedida = new Map<string, number>()
  for (const recepcion of filtered) {
    for (const detalle of recepcion.detalles) {
      const cant = detalle.cantidad || 0
      if (cant <= 0) continue
      const medida = detalle.medida || '—'
      globalByMedida.set(medida, (globalByMedida.get(medida) ?? 0) + cant)
    }
  }

  const totales = filas.reduce(
    (acc, f) => ({
      cantidadTrozos: acc.cantidadTrozos + f.cantidadTrozos,
      mts3Jas: acc.mts3Jas + f.mts3Jas,
      media: 0,
      diametroModa: '—',
    }),
    { cantidadTrozos: 0, mts3Jas: 0, media: 0, diametroModa: '—' }
  )
  totales.media = totales.cantidadTrozos > 0 ? totales.mts3Jas / totales.cantidadTrozos : 0
  totales.diametroModa = modaDiametro(globalByMedida)

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  const desde = fechaDesde || dates[0] || ''
  const hasta = fechaHasta || dates[dates.length - 1] || ''

  return {
    proveedor,
    fechaDesde: desde,
    fechaHasta: hasta,
    filas,
    totales,
  }
}

export function formatRecepcionDetalleProveedorPeriodo(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Recepción trozos del ${formatDateCL(desde)} al ${formatDateCL(hasta)}`
  }
  if (desde) return `Recepción trozos desde ${formatDateCL(desde)}`
  if (hasta) return `Recepción trozos hasta ${formatDateCL(hasta)}`
  return 'Recepción trozos — sin rango de fechas'
}

export function formatRecepcionDetalleProveedorDateRange(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Fecha inicial: ${formatDateCL(desde)} — Fecha final: ${formatDateCL(hasta)}`
  }
  if (desde) return `Fecha inicial: ${formatDateCL(desde)}`
  if (hasta) return `Fecha final: ${formatDateCL(hasta)}`
  return 'Sin rango de fechas'
}
