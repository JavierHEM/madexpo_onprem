import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'

const JORNADA_HORAS = 8.5

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

/** KPIs consumo: día calendario actual y mes (desde el 1.º hasta hoy), alineado a sigo-madexpo. */
export async function getAserrioConsumoKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  const [diaRows, mesRows] = await Promise.all([
    prisma.aserrio.findMany({
      where: { tipoRegistro: 'consumo', fecha: todayMid },
      select: { entradas: { select: { cantidad: true, mts3: true, trozo: { select: { medida: true } } } } },
    }),
    prisma.aserrio.findMany({
      where: {
        tipoRegistro: 'consumo',
        fecha: { gte: monthStart, lte: todayMid },
      },
      select: { entradas: { select: { cantidad: true, mts3: true, trozo: { select: { medida: true } } } } },
    }),
  ])

  function sumEntradas(rows: typeof diaRows) {
    let trozos = 0
    let m3 = 0
    for (const r of rows) {
      for (const e of r.entradas) {
        trozos += e.cantidad
        m3 += parseFloat(e.mts3.toString())
      }
    }
    return { trozos, m3 }
  }

  const dia = sumEntradas(diaRows)
  const mes = sumEntradas(mesRows)

  function diametroMasIngresos(rows: typeof diaRows): number | null {
    const byMedida = new Map<number, number>()
    for (const r of rows) {
      for (const e of r.entradas) {
        const medida = parseFloat(String(e.trozo.medida).replace(',', '.')) || 0
        if (!medida) continue
        byMedida.set(medida, (byMedida.get(medida) || 0) + e.cantidad)
      }
    }
    let best: number | null = null
    let bestC = 0
    for (const [m, c] of Array.from(byMedida.entries())) {
      if (c > bestC) {
        bestC = c
        best = m
      }
    }
    return best
  }

  const trozosPorHora = dia.trozos > 0 ? dia.trozos / JORNADA_HORAS : 0

  return {
    consumoTrozosDia: dia.trozos,
    consumoTrozosMes: mes.trozos,
    consumoM3Dia: dia.m3,
    consumoM3Mes: mes.m3,
    diametroPromedioDia: diametroMasIngresos(diaRows),
    trozosPorHora,
  }
}

export async function getAserrioProduccionKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  const tipoProd = {
    OR: [{ tipoRegistro: 'produccion' }, { tipoRegistro: null }],
  }

  const [diaRows, mesRows] = await Promise.all([
    prisma.aserrio.findMany({
      where: { AND: [tipoProd, { fecha: todayMid }] },
      select: { mts3: true },
    }),
    prisma.aserrio.findMany({
      where: { AND: [tipoProd, { fecha: { gte: monthStart, lte: todayMid } }] },
      select: { mts3: true },
    }),
  ])

  const sumM3 = (rows: typeof diaRows) =>
    rows.reduce((s, r) => s + parseFloat(r.mts3.toString()), 0)

  return {
    cantidadDia: diaRows.length,
    cantidadMes: mesRows.length,
    cantidadM3Dia: sumM3(diaRows),
    cantidadM3Mes: sumM3(mesRows),
  }
}
