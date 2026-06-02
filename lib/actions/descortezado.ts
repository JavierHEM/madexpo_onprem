'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'

function rev() {
  revalidatePath('/dashboard/descortezado')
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
  detalles: DescDetalleInput[]
}) {
  const { userId } = await requireCanEdit()
  const maquinaId = BigInt(data.maquinaId)
  const fecha = new Date(data.fecha + 'T12:00:00')

  /** Cabecera alineada a SIGO: total piezas buenas y M³ JAS útil; rechazo solo en detalle. */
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

  if (data.id) {
    const id = BigInt(data.id)
    await prisma.descortezado.update({
      where: { id },
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        total,
        mts3: String(mts3sum.toFixed(3)),
      },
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
  } else {
    const head = await prisma.descortezado.create({
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        total,
        mts3: String(mts3sum.toFixed(3)),
        m3RechazoCurvatura: '0',
        m3RechazoSobreDiametro: '0',
        m3RechazoOtros: '0',
      },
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
  }
  rev()
}

export async function deleteDescortezado(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', async () => {
    const bid = BigInt(id)
    await prisma.descortezadoDetalle.deleteMany({ where: { descortezadoId: bid } })
    await prisma.descortezado.delete({ where: { id: bid } })
  })
  rev()
}
