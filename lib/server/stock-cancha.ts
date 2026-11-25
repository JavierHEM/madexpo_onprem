import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'
import { revalidatePath } from 'next/cache'

function atNoon(ymd: string): Date {
  return new Date(`${ymd.slice(0, 10)}T12:00:00`)
}

/** Normaliza fecha Prisma / ISO a YYYY-MM-DD (calendario local del mediodía usado en el sistema). */
export function stockCanchaFechaToYmd(fecha: Date | string): string {
  if (typeof fecha === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) return fecha.slice(0, 10)
    const d = new Date(fecha)
    if (Number.isNaN(d.getTime())) return getLocalDateISO()
    return formatLocalYmd(d)
  }
  return formatLocalYmd(fecha)
}

/**
 * Las fechas llegan de columnas DATE: Prisma las entrega como medianoche UTC. Leerlas con getters
 * locales en un servidor en hora Chile (UTC-3/-4) daba el día anterior y desplazaba el stock en cancha.
 */
function formatLocalYmd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

function num(v: { toString(): string } | number | string | null | undefined): number {
  if (v == null) return 0
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

function round3(n: number): string {
  return (Math.round(n * 1000) / 1000).toFixed(3)
}

async function totalsForDate(ymd: string): Promise<{
  m3Recepcion: number
  m3Descortezado: number
  m3AserrioConsumo: number
}> {
  const day = atNoon(ymd)

  const [recepciones, descortezados, consumos] = await Promise.all([
    prisma.recepcion.findMany({
      where: { fecha: day },
      select: { detalles: { select: { mts3: true } } },
    }),
    prisma.descortezado.findMany({
      where: { fecha: day },
      select: { mts3: true },
    }),
    prisma.aserrio.findMany({
      where: { fecha: day, tipoRegistro: 'consumo' },
      select: { mts3: true },
    }),
  ])

  let m3Recepcion = 0
  for (const r of recepciones) {
    for (const d of r.detalles) m3Recepcion += num(d.mts3)
  }
  const m3Descortezado = descortezados.reduce((s, r) => s + num(r.mts3), 0)
  const m3AserrioConsumo = consumos.reduce((s, r) => s + num(r.mts3), 0)

  return { m3Recepcion, m3Descortezado, m3AserrioConsumo }
}

/** Recalcula (o elimina si queda en cero) el snapshot de un día. */
export async function recalcStockCanchaForDate(ymd: string): Promise<void> {
  const key = ymd.slice(0, 10)
  const { m3Recepcion, m3Descortezado, m3AserrioConsumo } = await totalsForDate(key)
  const m3StockCancha = m3Recepcion - m3Descortezado
  const day = atNoon(key)

  if (m3Recepcion === 0 && m3Descortezado === 0 && m3AserrioConsumo === 0) {
    await prisma.stockCanchaDiario.deleteMany({ where: { fecha: day } })
    return
  }

  await prisma.stockCanchaDiario.upsert({
    where: { fecha: day },
    create: {
      fecha: day,
      m3Recepcion: round3(m3Recepcion),
      m3Descortezado: round3(m3Descortezado),
      m3AserrioConsumo: round3(m3AserrioConsumo),
      m3StockCancha: round3(m3StockCancha),
    },
    update: {
      m3Recepcion: round3(m3Recepcion),
      m3Descortezado: round3(m3Descortezado),
      m3AserrioConsumo: round3(m3AserrioConsumo),
      m3StockCancha: round3(m3StockCancha),
    },
  })
}

export async function recalcStockCanchaForDates(fechas: Array<string | Date | null | undefined>) {
  const unique = new Set<string>()
  for (const f of fechas) {
    if (f == null || f === '') continue
    unique.add(stockCanchaFechaToYmd(f))
  }
  for (const ymd of Array.from(unique)) {
    await recalcStockCanchaForDate(ymd)
  }
}

/**
 * Reconstruye todos los snapshots desde recepción, descortezado y consumo aserradero.
 * Idempotente; útil en primer despliegue o reparación.
 */
export async function rebuildStockCanchaSnapshots(): Promise<number> {
  const [recepciones, descortezados, consumos] = await Promise.all([
    prisma.recepcion.findMany({
      select: { fecha: true, detalles: { select: { mts3: true } } },
    }),
    prisma.descortezado.findMany({ select: { fecha: true, mts3: true } }),
    prisma.aserrio.findMany({
      where: { tipoRegistro: 'consumo' },
      select: { fecha: true, mts3: true },
    }),
  ])

  const byDay = new Map<
    string,
    { m3Recepcion: number; m3Descortezado: number; m3AserrioConsumo: number }
  >()

  function bucket(ymd: string) {
    let b = byDay.get(ymd)
    if (!b) {
      b = { m3Recepcion: 0, m3Descortezado: 0, m3AserrioConsumo: 0 }
      byDay.set(ymd, b)
    }
    return b
  }

  for (const r of recepciones) {
    const b = bucket(stockCanchaFechaToYmd(r.fecha))
    for (const d of r.detalles) b.m3Recepcion += num(d.mts3)
  }
  for (const r of descortezados) {
    bucket(stockCanchaFechaToYmd(r.fecha)).m3Descortezado += num(r.mts3)
  }
  for (const r of consumos) {
    bucket(stockCanchaFechaToYmd(r.fecha)).m3AserrioConsumo += num(r.mts3)
  }

  await prisma.stockCanchaDiario.deleteMany({})

  const rows = Array.from(byDay.entries()).map(([ymd, v]) => ({
    fecha: atNoon(ymd),
    m3Recepcion: round3(v.m3Recepcion),
    m3Descortezado: round3(v.m3Descortezado),
    m3AserrioConsumo: round3(v.m3AserrioConsumo),
    m3StockCancha: round3(v.m3Recepcion - v.m3Descortezado),
  }))

  if (rows.length > 0) {
    await prisma.stockCanchaDiario.createMany({ data: rows })
  }

  return rows.length
}

export function revalidateStockCanchaPath() {
  revalidatePath('/dashboard/stock-cancha')
}

export async function getStockCanchaKpis() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const today = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  const [hoy, mesRows] = await Promise.all([
    prisma.stockCanchaDiario.findUnique({ where: { fecha: today } }),
    prisma.stockCanchaDiario.findMany({
      where: { fecha: { gte: monthStart, lte: today } },
    }),
  ])

  const stockDia = num(hoy?.m3StockCancha)
  const stockMes = mesRows.reduce((s, r) => s + num(r.m3StockCancha), 0)
  const recepcionMes = mesRows.reduce((s, r) => s + num(r.m3Recepcion), 0)
  const descortezadoMes = mesRows.reduce((s, r) => s + num(r.m3Descortezado), 0)

  return {
    stockDia,
    stockMes,
    recepcionDia: num(hoy?.m3Recepcion),
    descortezadoDia: num(hoy?.m3Descortezado),
    recepcionMes,
    descortezadoMes,
  }
}
