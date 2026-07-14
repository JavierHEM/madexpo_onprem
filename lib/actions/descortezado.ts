'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { recalcStockCanchaForDates, revalidateStockCanchaPath } from '@/lib/server/stock-cancha'

function rev() {
  revalidatePath('/dashboard/descortezado')
  revalidateStockCanchaPath()
}

export type DescDetalleInput = {
  trozoId: string
  cantidad: number
  cantidadRechazo: number
}

export async function saveDescortezado(data: {
  id?: string
  fecha: string
  maquinaId: string
  /** Rechazo manual (m³ JAS) sin trozos — se guarda en m3_rechazo_otros. */
  m3RechazoManual?: number
  detalles: DescDetalleInput[]
}) {
  const { userId } = await requireCanEdit()
  const maquinaId = BigInt(data.maquinaId)
  const fecha = new Date(data.fecha + 'T12:00:00')
  const m3RechazoManual = Math.max(0, data.m3RechazoManual ?? 0)

  /** Cabecera alineada a SIGO: total piezas buenas y M³ JAS útil; rechazo por sistema en detalle. */
  let total = 0
  let mts3sum = 0
  const trozos = await prisma.trozo.findMany({
    where: { id: { in: data.detalles.map((d) => BigInt(d.trozoId)) } },
  })
  const m3ByTrozo = new Map(trozos.map((t) => [t.id.toString(), parseFloat(t.mts3.toString())]))

  for (const d of data.detalles) {
    if (d.cantidad <= 0 && d.cantidadRechazo <= 0) continue
    const m = m3ByTrozo.get(d.trozoId) ?? 0
    total += d.cantidad
    mts3sum += d.cantidad * m
  }

  const hasDetalle = data.detalles.some((d) => d.cantidad > 0 || d.cantidadRechazo > 0)
  if (!hasDetalle && m3RechazoManual <= 0) {
    throw new Error('Ingrese al menos cantidad, rechazo por sistema o rechazo manual (m³ JAS).')
  }

  const headerData = {
    fecha,
    maquinaId,
    usuarioId: userId,
    total,
    mts3: String(mts3sum.toFixed(3)),
    m3RechazoCurvatura: '0',
    m3RechazoSobreDiametro: '0',
    m3RechazoOtros: String(m3RechazoManual.toFixed(3)),
  }

  if (data.id) {
    const id = BigInt(data.id)
    const prev = await prisma.descortezado.findUnique({ where: { id }, select: { fecha: true } })
    await prisma.descortezado.update({
      where: { id },
      data: headerData,
    })
    await prisma.descortezadoDetalle.deleteMany({ where: { descortezadoId: id } })
    for (const d of data.detalles) {
      if (d.cantidad <= 0 && d.cantidadRechazo <= 0) continue
      const m = m3ByTrozo.get(d.trozoId) ?? 0
      await prisma.descortezadoDetalle.create({
        data: {
          descortezadoId: id,
          trozoId: BigInt(d.trozoId),
          cantidad: d.cantidad,
          diametro: 0,
          mts3: String((d.cantidad * m).toFixed(3)),
          cantidadRechazo: d.cantidadRechazo,
          mts3Rechazo: String((d.cantidadRechazo * m).toFixed(3)),
        },
      })
    }
    await recalcStockCanchaForDates([prev?.fecha, data.fecha])
  } else {
    const head = await prisma.descortezado.create({
      data: headerData,
    })
    for (const d of data.detalles) {
      if (d.cantidad <= 0 && d.cantidadRechazo <= 0) continue
      const m = m3ByTrozo.get(d.trozoId) ?? 0
      await prisma.descortezadoDetalle.create({
        data: {
          descortezadoId: head.id,
          trozoId: BigInt(d.trozoId),
          cantidad: d.cantidad,
          diametro: 0,
          mts3: String((d.cantidad * m).toFixed(3)),
          cantidadRechazo: d.cantidadRechazo,
          mts3Rechazo: String((d.cantidadRechazo * m).toFixed(3)),
        },
      })
    }
    await recalcStockCanchaForDates([data.fecha])
  }
  rev()
}

export async function deleteDescortezado(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', async () => {
    const bid = BigInt(id)
    const prev = await prisma.descortezado.findUnique({ where: { id: bid }, select: { fecha: true } })
    await prisma.descortezadoDetalle.deleteMany({ where: { descortezadoId: bid } })
    await prisma.descortezado.delete({ where: { id: bid } })
    if (prev) await recalcStockCanchaForDates([prev.fecha])
  })
  rev()
}
