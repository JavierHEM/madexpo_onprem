import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

/** KPIs consumo re-aserrío: paquetes (sum cantidad entradas) y m³ por día / mes. */
export async function getReaserrioConsumoKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  const [diaRows, mesRows] = await Promise.all([
    prisma.reaserrio.findMany({
      where: { fecha: todayMid, entradas: { some: {} } },
      select: { entradas: { select: { cantidad: true, mts3: true } } },
    }),
    prisma.reaserrio.findMany({
      where: {
        fecha: { gte: monthStart, lte: todayMid },
        entradas: { some: {} },
      },
      select: { entradas: { select: { cantidad: true, mts3: true } } },
    }),
  ])

  function sum(rows: typeof diaRows) {
    let piezas = 0
    let m3 = 0
    for (const r of rows) {
      for (const e of r.entradas) {
        piezas += e.cantidad
        m3 += parseFloat(e.mts3.toString())
      }
    }
    return { piezas, m3 }
  }

  const dia = sum(diaRows)
  const mes = sum(mesRows)

  return {
    paquetesPiezasDia: dia.piezas,
    paquetesPiezasMes: mes.piezas,
    m3Dia: dia.m3,
    m3Mes: mes.m3,
  }
}

export async function getReaserrioProduccionKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  const [diaRows, mesRows] = await Promise.all([
    prisma.reaserrio.findMany({
      where: { fecha: todayMid, detalles: { some: {} } },
      select: { total: true, mts3: true },
    }),
    prisma.reaserrio.findMany({
      where: {
        fecha: { gte: monthStart, lte: todayMid },
        detalles: { some: {} },
      },
      select: { total: true, mts3: true },
    }),
  ])

  const sumM3 = (rows: typeof diaRows) =>
    rows.reduce((s, r) => s + parseFloat(r.mts3.toString()), 0)
  const sumPiezas = (rows: typeof diaRows) => rows.reduce((s, r) => s + r.total, 0)

  return {
    cantidadDia: sumPiezas(diaRows),
    cantidadMes: sumPiezas(mesRows),
    cantidadM3Dia: sumM3(diaRows),
    cantidadM3Mes: sumM3(mesRows),
  }
}
