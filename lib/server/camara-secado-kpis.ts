import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'

function dayBounds(ymd: string) {
  return {
    start: new Date(`${ymd}T00:00:00`),
    end: new Date(`${ymd}T23:59:59.999`),
  }
}

/** Solo las columnas que usa m3DesdePaquete. */
const paqueteM3Select = {
  cantidadPiezas: true,
  espesor: true,
  largo: true,
  ancho: true,
  aserrioDetalle: { select: { producto: { select: { mts3: true } } } },
} as const

/** Ingresos a cámara y m³ estimado. */
export async function getCamaraSecadoConsumoKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const { start: dayStart, end: dayEnd } = dayBounds(todayStr)
  const monthStart = new Date(`${firstDayStr}T00:00:00`)
  const monthEnd = dayBounds(todayStr).end

  const [diaRows, mesRows] = await Promise.all([
    prisma.camaraSecado.findMany({
      where: { fechaIngreso: { gte: dayStart, lte: dayEnd } },
      select: { paquete: { select: paqueteM3Select } },
    }),
    prisma.camaraSecado.findMany({
      where: { fechaIngreso: { gte: monthStart, lte: monthEnd } },
      select: { paquete: { select: paqueteM3Select } },
    }),
  ])

  function sumM3(rows: typeof diaRows) {
    return rows.reduce((s, r) => s + m3DesdePaquete(r.paquete), 0)
  }

  return {
    ingresosDia: diaRows.length,
    ingresosMes: mesRows.length,
    m3Dia: sumM3(diaRows),
    m3Mes: sumM3(mesRows),
  }
}

/** Salidas completadas. */
export async function getCamaraSecadoProduccionKPIs() {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const { start: dayStart, end: dayEnd } = dayBounds(todayStr)
  const monthStart = new Date(`${firstDayStr}T00:00:00`)
  const monthEnd = dayBounds(todayStr).end

  const [diaRows, mesRows] = await Promise.all([
    prisma.camaraSecado.findMany({
      where: {
        estado: 'completado',
        fechaSalidaReal: { gte: dayStart, lte: dayEnd },
      },
      select: { paquete: { select: paqueteM3Select } },
    }),
    prisma.camaraSecado.findMany({
      where: {
        estado: 'completado',
        fechaSalidaReal: { gte: monthStart, lte: monthEnd },
      },
      select: { paquete: { select: paqueteM3Select } },
    }),
  ])

  function sumM3(rows: typeof diaRows) {
    return rows.reduce((s, r) => s + m3DesdePaquete(r.paquete), 0)
  }

  return {
    salidasDia: diaRows.length,
    salidasMes: mesRows.length,
    m3Dia: sumM3(diaRows),
    m3Mes: sumM3(mesRows),
  }
}
