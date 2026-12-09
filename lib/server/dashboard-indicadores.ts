import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'
import { getAserrioConsumoKPIs } from '@/lib/server/aserrio-kpis'
import { getStockCanchaKpis } from '@/lib/server/stock-cancha'

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

function ymdLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Columnas `@db.Date`: Prisma las entrega a medianoche UTC, así que el día se lee en UTC. */
function ymdColumnaDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

const num = (v: { toString(): string } | null | undefined) => (v == null ? 0 : parseFloat(v.toString()) || 0)

export interface PuntoTendencia {
  fecha: string
  recepcion: number
  produccion: number
}

/**
 * Indicadores del mes para Inicio + tendencia diaria (recepción m³ JAS vs. producción de aserradero m³).
 * Recepción y aserrío usan columnas DATE: se agrupan por su día calendario (UTC), y la serie se arma con días locales.
 */
export async function getDashboardIndicadores(dias = 14) {
  const hoyStr = getLocalDateISO()
  const hoy = atNoon(hoyStr)
  const desde = new Date(hoy)
  desde.setDate(desde.getDate() - (dias - 1))
  const inicioMes = atNoon(`${hoyStr.slice(0, 7)}-01`)
  const inicioMesReal = new Date(`${hoyStr.slice(0, 7)}-01T00:00:00`)

  const tipoProd = { OR: [{ tipoRegistro: 'produccion' }, { tipoRegistro: null }] }

  const [recepciones, producciones, consumo, produccionMes, stock, paradas, enCamara] = await Promise.all([
    prisma.recepcion.findMany({
      where: { fecha: { gte: desde, lte: hoy } },
      select: { fecha: true, detalles: { select: { mts3: true } } },
    }),
    prisma.aserrio.findMany({
      where: { AND: [tipoProd, { fecha: { gte: desde, lte: hoy } }] },
      select: { fecha: true, mts3: true },
    }),
    getAserrioConsumoKPIs(),
    prisma.aserrio.findMany({
      where: { AND: [tipoProd, { fecha: { gte: inicioMes, lte: hoy } }] },
      select: { mts3: true },
    }),
    getStockCanchaKpis(),
    prisma.tiempoMuerto.findMany({
      where: { fechaInicio: { gte: inicioMesReal } },
      select: { fechaInicio: true, fechaFin: true, m3Perdidos: true },
    }),
    prisma.camaraSecado.count({ where: { estado: 'en_proceso', fechaSalidaReal: null } }),
  ])

  // Serie diaria con todos los días (incluidos los sin movimiento)
  const mapa = new Map<string, PuntoTendencia>()
  for (let i = 0; i < dias; i++) {
    const d = new Date(desde)
    d.setDate(d.getDate() + i)
    const k = ymdLocal(d)
    mapa.set(k, { fecha: k, recepcion: 0, produccion: 0 })
  }
  for (const r of recepciones) {
    const p = mapa.get(ymdColumnaDate(r.fecha))
    if (p) p.recepcion += r.detalles.reduce((s, d) => s + num(d.mts3), 0)
  }
  for (const a of producciones) {
    const p = mapa.get(ymdColumnaDate(a.fecha))
    if (p) p.produccion += num(a.mts3)
  }

  const m3ProducidosMes = produccionMes.reduce((s, r) => s + num(r.mts3), 0)
  const m3ConsumidosMes = consumo.consumoM3Mes
  const ahora = Date.now()
  const horasParadas = paradas.reduce((s, p) => {
    const fin = p.fechaFin ? p.fechaFin.getTime() : ahora
    return s + Math.max(0, fin - p.fechaInicio.getTime()) / 3_600_000
  }, 0)

  return {
    tendencia: Array.from(mapa.values()),
    rendimientoMes: m3ConsumidosMes > 0 ? m3ProducidosMes / m3ConsumidosMes : null,
    m3ProducidosMes,
    m3ConsumidosMes,
    stockCanchaMes: stock.stockMes,
    paradasMes: paradas.length,
    horasParadasMes: horasParadas,
    m3PerdidosMes: paradas.reduce((s, p) => s + num(p.m3Perdidos), 0),
    paquetesEnCamara: enCamara,
  }
}
