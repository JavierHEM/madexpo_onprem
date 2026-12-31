import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import type { SalidaListRow, SalidasListKpis } from '@/lib/salidas-list-types'
import { SALIDA_DOC_ESTADO } from '@/lib/salida-constants'

export function fechaHoraWhere(desde?: string, hasta?: string): Prisma.SalidaDocumentoWhereInput {
  if (!desde && !hasta) return {}
  const fechaHora: Prisma.DateTimeFilter = {}
  if (desde) fechaHora.gte = new Date(`${desde}T00:00:00`)
  if (hasta) fechaHora.lte = new Date(`${hasta}T23:59:59.999`)
  return { fechaHora }
}

export async function listSalidaDocumentos(
  desde?: string,
  hasta?: string,
  take = 500
): Promise<SalidaListRow[]> {
  const where = fechaHoraWhere(desde, hasta)
  const docs = await prisma.salidaDocumento.findMany({
    where,
    orderBy: { fechaHora: 'desc' },
    take,
    include: { _count: { select: { lineas: true } } },
  })

  return docs.map((d) => ({
    id: d.id.toString(),
    numeroDocumento: d.numeroDocumento,
    fechaHora: d.fechaHora.toISOString(),
    cliente: d.cliente?.trim() ?? '',
    tipoSalida: d.tipoSalida,
    estado: d.estado,
    lineasCount: d._count.lineas,
  }))
}

export function salidasListKpisFromRows(rows: SalidaListRow[]): SalidasListKpis {
  return {
    total: rows.length,
    borradores: rows.filter((r) => r.estado === SALIDA_DOC_ESTADO.borrador).length,
    confirmadas: rows.filter((r) => r.estado === SALIDA_DOC_ESTADO.confirmada).length,
    anuladas: rows.filter((r) => r.estado === SALIDA_DOC_ESTADO.anulada).length,
    lineasTotales: rows.reduce((s, r) => s + r.lineasCount, 0),
  }
}

export async function getSalidasListKpis(desde?: string, hasta?: string): Promise<SalidasListKpis> {
  const where = fechaHoraWhere(desde, hasta)

  const [total, borradores, confirmadas, anuladas, lineasAgg] = await Promise.all([
    prisma.salidaDocumento.count({ where }),
    prisma.salidaDocumento.count({
      where: { ...where, estado: SALIDA_DOC_ESTADO.borrador },
    }),
    prisma.salidaDocumento.count({
      where: { ...where, estado: SALIDA_DOC_ESTADO.confirmada },
    }),
    prisma.salidaDocumento.count({
      where: { ...where, estado: SALIDA_DOC_ESTADO.anulada },
    }),
    prisma.salidaDocumentoLinea.count({
      where: { documento: where },
    }),
  ])

  return {
    total,
    borradores,
    confirmadas,
    anuladas,
    lineasTotales: lineasAgg,
  }
}
