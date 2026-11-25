import { formatDateCL } from '@/lib/date'
import type { DescortezadoProductionRow } from '@/components/descortezado/types'

export type DescortezadoReportRow = {
  diametro: string
  trozos: number
  volumenM3: number
  volumenJasM3: number
  cantRechazo: number
  jasRechazoM3: number
}

export type DescortezadoRechazoResumen = {
  valor: number
  m3: number
  jasM3: number
}

export type DescortezadoReportData = {
  fechaDesde: string
  fechaHasta: string
  filas: DescortezadoReportRow[]
  subtotales: DescortezadoReportRow
  rechazoSistema: DescortezadoRechazoResumen
  rechazoManual: DescortezadoRechazoResumen
  rechazoTotales: DescortezadoRechazoResumen
}

function fmtMedida(m: string) {
  const s = String(m).trim()
  if (s.includes('"')) return s
  return `${s}"`
}

function normalizeDateInput(date: string | Date): string {
  if (typeof date === 'string') {
    if (date.includes('T')) return date.split('T')[0]!
    return date.slice(0, 10)
  }
  // Columna DATE: Prisma la entrega como medianoche UTC; con getters locales (hora Chile) daba el día anterior.
  const y = date.getUTCFullYear()
  const mo = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${mo}-${d}`
}

function parseManualRechazoJas(row: DescortezadoProductionRow): number {
  return parseFloat(row.m3RechazoManual || '0') || 0
}

/** Agrega producción filtrada por rango de fechas al formato del reporte cliente. */
export function buildDescortezadoReport(
  production: DescortezadoProductionRow[],
  fechaDesde: string,
  fechaHasta: string
): DescortezadoReportData {
  const filtered = production.filter((item) => {
    const d = normalizeDateInput(item.fecha)
    if (fechaDesde && d < fechaDesde) return false
    if (fechaHasta && d > fechaHasta) return false
    return true
  })

  const byTrozo = new Map<
    string,
    {
      diametro: string
      sortKey: number
      trozos: number
      volumenM3: number
      volumenJasM3: number
      cantRechazo: number
      jasRechazoM3: number
    }
  >()

  let rechazoSistemaValor = 0
  let rechazoSistemaJas = 0
  let rechazoManualJas = 0

  for (const record of filtered) {
    rechazoManualJas += parseManualRechazoJas(record)

    for (const detalle of record.detalles ?? []) {
      if (!detalle.trozo) continue
      const cant = detalle.cantidad || 0
      const rej = detalle.cantidadRechazo || 0
      const jasUtil = parseFloat(detalle.mts3?.toString() || '0') || 0
      const jasRej = parseFloat(detalle.mts3Rechazo?.toString() || '0') || 0
      if (cant <= 0 && rej <= 0) continue

      const tid = detalle.trozoId
      const diametro = fmtMedida(detalle.trozo.medida)
      const sortKey = parseFloat(detalle.trozo.medida.replace(/[^\d.]/g, '')) || 0

      if (!byTrozo.has(tid)) {
        byTrozo.set(tid, {
          diametro,
          sortKey,
          trozos: 0,
          volumenM3: 0,
          volumenJasM3: 0,
          cantRechazo: 0,
          jasRechazoM3: 0,
        })
      }
      const row = byTrozo.get(tid)!
      row.trozos += cant
      row.volumenJasM3 += jasUtil
      row.volumenM3 += jasUtil
      row.cantRechazo += rej
      row.jasRechazoM3 += jasRej

      rechazoSistemaValor += rej
      rechazoSistemaJas += jasRej
    }
  }

  const filas: DescortezadoReportRow[] = Array.from(byTrozo.values())
    .sort((a, b) => a.sortKey - b.sortKey)
    .map((r) => ({
      diametro: r.diametro,
      trozos: r.trozos,
      volumenM3: r.volumenM3,
      volumenJasM3: r.volumenJasM3,
      cantRechazo: r.cantRechazo,
      jasRechazoM3: r.jasRechazoM3,
    }))

  const subtotales = filas.reduce<DescortezadoReportRow>(
    (acc, r) => ({
      diametro: 'Subtotales',
      trozos: acc.trozos + r.trozos,
      volumenM3: acc.volumenM3 + r.volumenM3,
      volumenJasM3: acc.volumenJasM3 + r.volumenJasM3,
      cantRechazo: acc.cantRechazo + r.cantRechazo,
      jasRechazoM3: acc.jasRechazoM3 + r.jasRechazoM3,
    }),
    {
      diametro: 'Subtotales',
      trozos: 0,
      volumenM3: 0,
      volumenJasM3: 0,
      cantRechazo: 0,
      jasRechazoM3: 0,
    }
  )

  const rechazoSistema: DescortezadoRechazoResumen = {
    valor: rechazoSistemaValor,
    m3: rechazoSistemaJas,
    jasM3: rechazoSistemaJas,
  }

  const rechazoManual: DescortezadoRechazoResumen = {
    valor: 0,
    m3: rechazoManualJas,
    jasM3: rechazoManualJas,
  }

  const rechazoTotales: DescortezadoRechazoResumen = {
    valor: rechazoSistema.valor + rechazoManual.valor,
    m3: rechazoSistema.m3 + rechazoManual.m3,
    jasM3: rechazoSistema.jasM3 + rechazoManual.jasM3,
  }

  const dates = filtered.map((r) => normalizeDateInput(r.fecha)).sort()
  const desde = fechaDesde || dates[0] || ''
  const hasta = fechaHasta || dates[dates.length - 1] || ''

  return {
    fechaDesde: desde,
    fechaHasta: hasta,
    filas,
    subtotales,
    rechazoSistema,
    rechazoManual,
    rechazoTotales,
  }
}

export function formatReportDateRange(desde: string, hasta: string): string {
  if (desde && hasta) {
    return `Fecha desde ${formatDateCL(desde)} hasta ${formatDateCL(hasta)}`
  }
  if (desde) return `Fecha desde ${formatDateCL(desde)}`
  if (hasta) return `Fecha hasta ${formatDateCL(hasta)}`
  return 'Fecha: todos los registros'
}
