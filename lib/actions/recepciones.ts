'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'

function rev() {
  revalidatePath('/dashboard/recepcion')
}

export type RecepcionDetalleInput = {
  trozoId: string
  cantidad: number
  cantidadRechazo: number
  mts3: string
  mts3Rechazo: string
}

export async function saveRecepcion(data: {
  id?: string
  numeroGuia: string
  fecha: string
  proveedorId: string
  predioId: string
  patente?: string
  chofer?: string
  tipoMadera?: string
  observaciones?: string
  detalles: RecepcionDetalleInput[]
}) {
  const { userId } = await requireCanEdit()
  const proveedorId = BigInt(data.proveedorId)
  const predioId = BigInt(data.predioId)
  let cantidadM3 = 0
  for (const d of data.detalles) {
    cantidadM3 += parseFloat(d.mts3.replace(',', '.')) || 0
    cantidadM3 += parseFloat(d.mts3Rechazo.replace(',', '.')) || 0
  }

  if (data.id) {
    const id = parseInt(data.id, 10)
    await prisma.recepcion.update({
      where: { id },
      data: {
        numeroGuia: data.numeroGuia.trim(),
        fecha: new Date(data.fecha + 'T12:00:00'),
        proveedorId,
        predioId,
        patente: data.patente?.trim() || null,
        chofer: data.chofer?.trim() || null,
        tipoMadera: data.tipoMadera?.trim() || null,
        observaciones: data.observaciones?.trim() || null,
        cantidadM3: String(cantidadM3),
        usuarioId: userId,
      },
    })
    await prisma.recepcionDetalle.deleteMany({ where: { recepcionId: id } })
    for (const d of data.detalles) {
      if (d.cantidad <= 0 && d.cantidadRechazo <= 0) continue
      await prisma.recepcionDetalle.create({
        data: {
          recepcionId: id,
          trozoId: BigInt(d.trozoId),
          cantidad: d.cantidad,
          cantidadRechazo: d.cantidadRechazo,
          mts3: d.mts3.replace(',', '.'),
          mts3Rechazo: d.mts3Rechazo.replace(',', '.'),
        },
      })
    }
  } else {
    const r = await prisma.recepcion.create({
      data: {
        numeroGuia: data.numeroGuia.trim(),
        fecha: new Date(data.fecha + 'T12:00:00'),
        proveedorId,
        predioId,
        patente: data.patente?.trim() || null,
        chofer: data.chofer?.trim() || null,
        tipoMadera: data.tipoMadera?.trim() || null,
        observaciones: data.observaciones?.trim() || null,
        cantidadM3: String(cantidadM3),
        usuarioId: userId,
      },
    })
    for (const d of data.detalles) {
      if (d.cantidad <= 0 && d.cantidadRechazo <= 0) continue
      await prisma.recepcionDetalle.create({
        data: {
          recepcionId: r.id,
          trozoId: BigInt(d.trozoId),
          cantidad: d.cantidad,
          cantidadRechazo: d.cantidadRechazo,
          mts3: d.mts3.replace(',', '.'),
          mts3Rechazo: d.mts3Rechazo.replace(',', '.'),
        },
      })
    }
  }
  rev()
}

export async function deleteRecepcion(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', () => prisma.recepcion.delete({ where: { id: parseInt(id, 10) } }))
  rev()
}
