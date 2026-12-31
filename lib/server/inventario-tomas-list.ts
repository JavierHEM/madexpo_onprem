import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

function dateRangeWhere(desde?: string, hasta?: string): Prisma.InventarioTomaWhereInput {
  if (!desde && !hasta) return {}
  const fechaInventario: Prisma.DateTimeFilter = {}
  if (desde) fechaInventario.gte = new Date(`${desde}T00:00:00`)
  if (hasta) fechaInventario.lte = new Date(`${hasta}T23:59:59.999`)
  return { fechaInventario }
}

export type InventarioTomasKpis = {
  tomas: number
  totalPiezas: number
  productosDistintos: number
  lineasQr: number
  lineasManual: number
}

export async function getInventarioTomasKpis(
  desde?: string,
  hasta?: string
): Promise<InventarioTomasKpis> {
  const where = dateRangeWhere(desde, hasta)
  const tomas = await prisma.inventarioToma.findMany({
    where,
    include: {
      lineas: { select: { tipo: true } },
      consolidado: { select: { piezasTotales: true, productoId: true } },
    },
  })

  let totalPiezas = 0
  const productos = new Set<string>()
  let lineasQr = 0
  let lineasManual = 0

  for (const t of tomas) {
    for (const c of t.consolidado) {
      totalPiezas += c.piezasTotales
      productos.add(c.productoId.toString())
    }
    for (const l of t.lineas) {
      if (l.tipo === 'qr') lineasQr += 1
      else lineasManual += 1
    }
  }

  return {
    tomas: tomas.length,
    totalPiezas,
    productosDistintos: productos.size,
    lineasQr,
    lineasManual,
  }
}

export async function listInventarioTomas(desde?: string, hasta?: string) {
  const where = dateRangeWhere(desde, hasta)
  return prisma.inventarioToma.findMany({
    where,
    include: {
      sector: { select: { id: true, nombre: true } },
      subsector: { select: { id: true, nombre: true } },
      lineas: { select: { id: true, tipo: true, cantidadPiezas: true } },
      consolidado: { select: { piezasTotales: true, productoId: true } },
    },
    orderBy: [{ fechaInventario: 'desc' }, { createdAt: 'desc' }],
    take: 500,
  })
}

export async function getInventarioTomaById(id: bigint) {
  return prisma.inventarioToma.findUnique({
    where: { id },
    include: {
      sector: true,
      subsector: true,
      lineas: {
        include: {
          producto: {
            select: { id: true, nombre: true, mts3: true, centroCosto: { select: { codigo: true } } },
          },
        },
        orderBy: { id: 'asc' },
      },
      consolidado: {
        include: { producto: { select: { id: true, nombre: true, mts3: true } } },
        orderBy: { piezasTotales: 'desc' },
      },
    },
  })
}
