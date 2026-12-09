import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

/** KPIs listado recepción: día calendario y mes en curso (M³ JAS = volumen bueno por línea). */
export async function getRecepcionKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)

  // Ayer y el mismo tramo del mes anterior (día 1 al mismo día, acotado al largo del mes)
  const ayer = new Date(todayMid)
  ayer.setDate(ayer.getDate() - 1)
  const dia = Number(todayStr.slice(8, 10))
  const mesAntInicio = new Date(monthStart)
  mesAntInicio.setMonth(mesAntInicio.getMonth() - 1)
  const ultimoDiaMesAnt = new Date(monthStart.getFullYear(), monthStart.getMonth(), 0).getDate()
  const mesAntCorte = new Date(mesAntInicio)
  mesAntCorte.setDate(Math.min(dia, ultimoDiaMesAnt))

  const [hoyRows, mesRows, registrosAyer, mesAntRows] = await Promise.all([
    prisma.recepcion.findMany({
      where: { fecha: todayMid },
      select: {
        detalles: { select: { mts3: true, cantidad: true, trozo: { select: { medida: true } } } },
      },
    }),
    prisma.recepcion.findMany({
      where: { fecha: { gte: monthStart, lte: todayMid } },
      select: {
        detalles: {
          select: { mts3: true, mts3Rechazo: true, cantidad: true, trozo: { select: { medida: true } } },
        },
      },
    }),
    prisma.recepcion.count({ where: { fecha: ayer } }),
    prisma.recepcion.findMany({
      where: { fecha: { gte: mesAntInicio, lte: mesAntCorte } },
      select: { detalles: { select: { mts3: true } } },
    }),
  ])

  function sumM3Bueno(rows: { detalles: { mts3: { toString(): string } }[] }[]) {
    let m = 0
    for (const r of rows) {
      for (const d of r.detalles) {
        m += parseFloat(d.mts3.toString())
      }
    }
    return m
  }

  function diametroMasRecepcion(rows: typeof hoyRows): string | null {
    const byMedida = new Map<number, number>()
    for (const r of rows) {
      for (const d of r.detalles) {
        const trozo = d.trozo
        if (!trozo) continue
        const medida = parseFloat(String(trozo.medida).replace(',', '.')) || 0
        if (!medida) continue
        byMedida.set(medida, (byMedida.get(medida) || 0) + d.cantidad)
      }
    }
    let best: number | null = null
    let bestC = 0
    for (const [mm, c] of Array.from(byMedida.entries())) {
      if (c > bestC) {
        bestC = c
        best = mm
      }
    }
    if (best == null) return null
    const rounded = Number.isInteger(best) ? String(best) : String(best)
    return `${rounded}"`
  }

  return {
    registrosDia: hoyRows.length,
    m3JasDia: sumM3Bueno(hoyRows),
    m3JasMes: sumM3Bueno(mesRows),
    diametroDia: diametroMasRecepcion(hoyRows),
    registrosAyer,
    m3JasMesAnterior: sumM3Bueno(mesAntRows),
    m3RechazoMes: mesRows.reduce(
      (s, r) => s + r.detalles.reduce((a, d) => a + parseFloat(d.mts3Rechazo.toString()), 0),
      0
    ),
  }
}
