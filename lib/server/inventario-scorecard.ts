import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'

const paqueteSelect = {
  cantidadPiezas: true,
  espesor: true,
  largo: true,
  ancho: true,
  estado: true,
  aserrioDetalle: { select: { producto: { select: { mts3: true } } } },
} as const

type PaqueteM3 = {
  cantidadPiezas: number
  espesor: unknown
  largo: unknown
  ancho: unknown
  estado: string | null
  aserrioDetalle: { producto: { mts3: unknown } | null } | null
}

function sumM3FromRows(
  rows: { cantidadActual: number; paquete: PaqueteM3 }[]
): { m3: number; piezas: number } {
  let m3 = 0
  let piezas = 0
  for (const r of rows) {
    piezas += r.cantidadActual
    m3 += m3DesdePaquete(r.paquete)
  }
  return { m3, piezas }
}

/** KPIs globales de inventario (tabla `inventario`). */
export async function getInventarioScorecardGlobal() {
  const [count, sumAgg, activosCount, allForM3] = await Promise.all([
    prisma.inventario.count(),
    prisma.inventario.aggregate({ _sum: { cantidadActual: true } }),
    prisma.inventario.count({
      where: {
        paquete: {
          OR: [
            { estado: null },
            { estado: { equals: 'activo', mode: 'insensitive' } },
          ],
        },
      },
    }),
    prisma.inventario.findMany({
      select: {
        cantidadActual: true,
        paquete: { select: paqueteSelect },
      },
    }),
  ])

  const { m3 } = sumM3FromRows(allForM3 as { cantidadActual: number; paquete: PaqueteM3 }[])
  const piezasTotales = sumAgg._sum.cantidadActual ?? 0

  return {
    filas: count,
    piezasTotales,
    m3Estimado: m3,
    paquetesActivos: activosCount,
  }
}

/** KPIs para un subconjunto (p. ej. búsqueda). */
export async function getInventarioScorecardWhere(where: Prisma.InventarioWhereInput) {
  const [count, sumAgg, rows] = await Promise.all([
    prisma.inventario.count({ where }),
    prisma.inventario.aggregate({ where, _sum: { cantidadActual: true } }),
    prisma.inventario.findMany({
      where,
      select: {
        cantidadActual: true,
        paquete: { select: paqueteSelect },
      },
    }),
  ])

  const { m3 } = sumM3FromRows(rows as { cantidadActual: number; paquete: PaqueteM3 }[])
  return {
    filas: count,
    piezasTotales: sumAgg._sum.cantidadActual ?? 0,
    m3Estimado: m3,
  }
}
