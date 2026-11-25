import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

/** KPIs descortezado: mismo criterio que sigo-madexpo (cabecera mts3 = m³ JAS útil del día). */
export async function getDescortezadoKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  const [diaRows, mesRows] = await Promise.all([
    prisma.descortezado.findMany({
      where: { fecha: todayMid },
      select: { id: true, mts3: true, m3RechazoOtros: true },
    }),
    prisma.descortezado.findMany({
      where: { fecha: { gte: monthStart, lte: todayMid } },
      select: { id: true, mts3: true, m3RechazoOtros: true },
    }),
  ])

  const cantidadDia = diaRows.length
  const cantidadM3Dia = diaRows.reduce((s, r) => s + parseFloat(r.mts3.toString()), 0)
  const cantidadMes = mesRows.length
  const cantidadM3Mes = mesRows.reduce((s, r) => s + parseFloat(r.mts3.toString()), 0)

  const idsDia = diaRows.map((r) => r.id)
  const idsMes = mesRows.map((r) => r.id)

  let rechazoM3Dia = diaRows.reduce((s, r) => s + parseFloat(r.m3RechazoOtros?.toString() ?? '0'), 0)
  let rechazoM3Mes = mesRows.reduce((s, r) => s + parseFloat(r.m3RechazoOtros?.toString() ?? '0'), 0)
  if (idsDia.length > 0) {
    const agg = await prisma.descortezadoDetalle.aggregate({
      where: { descortezadoId: { in: idsDia } },
      _sum: { mts3Rechazo: true },
    })
    rechazoM3Dia += parseFloat(agg._sum.mts3Rechazo?.toString() ?? '0')
  }
  if (idsMes.length > 0) {
    const agg = await prisma.descortezadoDetalle.aggregate({
      where: { descortezadoId: { in: idsMes } },
      _sum: { mts3Rechazo: true },
    })
    rechazoM3Mes += parseFloat(agg._sum.mts3Rechazo?.toString() ?? '0')
  }

  let medidaTrozoMayorRecepcionDia: string | null = null
  if (idsDia.length > 0) {
    const detalles = await prisma.descortezadoDetalle.findMany({
      where: { descortezadoId: { in: idsDia } },
      select: { trozoId: true, cantidad: true, trozo: { select: { medida: true } } },
    })
    const byTrozo = new Map<string, { suma: number; medida: string }>()
    for (const d of detalles) {
      if (!d.trozoId || !d.trozo) continue
      const tid = d.trozoId.toString()
      const cantidad = d.cantidad || 0
      const medida = String(d.trozo.medida)
      const prev = byTrozo.get(tid) ?? { suma: 0, medida }
      prev.suma += cantidad
      prev.medida = medida
      byTrozo.set(tid, prev)
    }
    let bestC = 0
    for (const v of Array.from(byTrozo.values())) {
      if (v.suma > bestC) {
        bestC = v.suma
        medidaTrozoMayorRecepcionDia = v.medida
      }
    }
  }

  return {
    cantidadDia,
    cantidadM3Dia,
    cantidadMes,
    cantidadM3Mes,
    rechazoM3Dia,
    rechazoM3Mes,
    medidaTrozoMayorRecepcionDia,
  }
}
