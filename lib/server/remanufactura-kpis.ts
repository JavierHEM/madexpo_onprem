import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'
import { whereRemanufacturaConsumoSector, whereRemanufacturaProduccionSector } from '@/lib/server/remanufactura-queries'

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

function paquetesDesdeRegistro(r: {
  total: number
  entradas: { id: unknown }[]
  detalles: { numeroPaquetes: number | null }[]
}): number {
  const np = r.detalles[0]?.numeroPaquetes
  if (np != null && np > 0) return np
  if (r.entradas.length > 0) return r.entradas.length
  return 1
}

export async function getRemanufacturaConsumoKPIs(sector: 1 | 2) {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)
  const base = whereRemanufacturaConsumoSector(sector)

  const [diaRows, mesRows] = await Promise.all([
    prisma.remanufactura.findMany({
      where: { ...base, fecha: todayMid },
      select: {
        total: true,
        mts3: true,
        entradas: { select: { id: true } },
        detalles: { select: { numeroPaquetes: true }, orderBy: { id: 'asc' } },
      },
    }),
    prisma.remanufactura.findMany({
      where: {
        ...base,
        fecha: { gte: monthStart, lte: todayMid },
      },
      select: {
        total: true,
        mts3: true,
        entradas: { select: { id: true } },
        detalles: { select: { numeroPaquetes: true }, orderBy: { id: 'asc' } },
      },
    }),
  ])

  function sum(rows: typeof diaRows) {
    let piezas = 0
    let paquetes = 0
    let m3 = 0
    for (const r of rows) {
      piezas += r.total
      paquetes += paquetesDesdeRegistro(r)
      m3 += parseFloat(r.mts3.toString())
    }
    return { piezas, paquetes, m3 }
  }

  const dia = sum(diaRows)
  const mes = sum(mesRows)

  return {
    piezasDia: dia.piezas,
    piezasMes: mes.piezas,
    paquetesDia: dia.paquetes,
    paquetesMes: mes.paquetes,
    m3Dia: dia.m3,
    m3Mes: mes.m3,
  }
}

export async function getRemanufacturaProduccionKPIs(sector: 1 | 2) {
  const todayStr = getLocalDateISO()
  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const todayMid = atNoon(todayStr)
  const monthStart = atNoon(firstDayStr)
  const base = whereRemanufacturaProduccionSector(sector)

  const [diaRows, mesRows] = await Promise.all([
    prisma.remanufactura.findMany({
      where: { ...base, fecha: todayMid },
      select: { total: true, mts3: true, detalles: { select: { numeroPaquetes: true } } },
    }),
    prisma.remanufactura.findMany({
      where: {
        ...base,
        fecha: { gte: monthStart, lte: todayMid },
      },
      select: { total: true, mts3: true, detalles: { select: { numeroPaquetes: true } } },
    }),
  ])

  function sum(rows: typeof diaRows) {
    let piezas = 0
    let paquetes = 0
    let m3 = 0
    for (const r of rows) {
      piezas += r.total
      const np = r.detalles[0]?.numeroPaquetes
      paquetes += np != null && np > 0 ? np : 1
      m3 += parseFloat(r.mts3.toString())
    }
    return { piezas, paquetes, m3 }
  }

  const dia = sum(diaRows)
  const mes = sum(mesRows)

  return {
    piezasDia: dia.piezas,
    piezasMes: mes.piezas,
    paquetesDia: dia.paquetes,
    paquetesMes: mes.paquetes,
    m3Dia: dia.m3,
    m3Mes: mes.m3,
  }
}
