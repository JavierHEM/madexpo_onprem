'use server'

import { z } from 'zod'
import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { parseFechaISO, parseId, zodMessage } from '@/lib/validation'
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

const detalleSchema = z.object({
  trozoId: z.string().regex(/^\d+$/, 'Trozo inválido').max(19, 'Trozo inválido'),
  cantidad: z.number().int('Cantidad no válida'),
  cantidadRechazo: z.number().int('Cantidad de rechazo no válida'),
})

const saveSchema = z.object({
  id: z.string().optional(),
  fecha: z.string(),
  maquinaId: z.string(),
  m3RechazoManual: z.number().finite('Rechazo manual no válido').optional(),
  detalles: z.array(detalleSchema).max(500, 'Demasiadas líneas de detalle'),
})

export async function saveDescortezado(data: {
  id?: string
  fecha: string
  maquinaId: string
  /** Rechazo manual (m³ JAS) sin trozos — se guarda en m3_rechazo_otros. */
  m3RechazoManual?: number
  detalles: DescDetalleInput[]
}) {
  const { userId } = await requireCanEdit()
  const parsed = saveSchema.safeParse(data)
  if (!parsed.success) throw new Error(zodMessage(parsed.error))
  const input = parsed.data
  const maquinaId = parseId(input.maquinaId, 'Máquina')
  const fechaISO = parseFechaISO(input.fecha)
  const fecha = new Date(fechaISO + 'T12:00:00')
  const m3RechazoManual = Math.max(0, input.m3RechazoManual ?? 0)
  const detalles = input.detalles

  /** Cabecera alineada a SIGO: total piezas buenas y M³ JAS útil; rechazo por sistema en detalle. */
  let total = 0
  let mts3sum = 0
  const trozos = await prisma.trozo.findMany({
    where: { id: { in: detalles.map((d) => parseId(d.trozoId, 'Trozo')) } },
  })
  const m3ByTrozo = new Map(trozos.map((t) => [t.id.toString(), parseFloat(t.mts3.toString())]))

  for (const d of detalles) {
    if (d.cantidad <= 0 && d.cantidadRechazo <= 0) continue
    const m = m3ByTrozo.get(d.trozoId) ?? 0
    total += d.cantidad
    mts3sum += d.cantidad * m
  }

  const hasDetalle = detalles.some((d) => d.cantidad > 0 || d.cantidadRechazo > 0)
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

  const detalleRows = (descortezadoId: bigint) =>
    detalles
      .filter((d) => d.cantidad > 0 || d.cantidadRechazo > 0)
      .map((d) => {
        const m = m3ByTrozo.get(d.trozoId) ?? 0
        return {
          descortezadoId,
          trozoId: BigInt(d.trozoId),
          cantidad: d.cantidad,
          diametro: 0,
          mts3: String((d.cantidad * m).toFixed(3)),
          cantidadRechazo: d.cantidadRechazo,
          mts3Rechazo: String((d.cantidadRechazo * m).toFixed(3)),
        }
      })

  if (input.id) {
    const id = parseId(input.id, 'Registro')
    const prev = await prisma.descortezado.findUnique({ where: { id }, select: { fecha: true } })
    await prisma.$transaction(async (tx) => {
      await tx.descortezado.update({
        where: { id },
        data: headerData,
      })
      await tx.descortezadoDetalle.deleteMany({ where: { descortezadoId: id } })
      const rows = detalleRows(id)
      if (rows.length > 0) await tx.descortezadoDetalle.createMany({ data: rows })
    })
    await recalcStockCanchaForDates([prev?.fecha, fechaISO])
  } else {
    await prisma.$transaction(async (tx) => {
      const head = await tx.descortezado.create({
        data: headerData,
      })
      const rows = detalleRows(head.id)
      if (rows.length > 0) await tx.descortezadoDetalle.createMany({ data: rows })
    })
    await recalcStockCanchaForDates([fechaISO])
  }
  rev()
}

export async function deleteDescortezado(id: string) {
  await requireCanEdit()
  const bid = parseId(id, 'Registro')
  await withActionErrors('delete', async () => {
    const prev = await prisma.descortezado.findUnique({ where: { id: bid }, select: { fecha: true } })
    await prisma.$transaction(async (tx) => {
      await tx.descortezadoDetalle.deleteMany({ where: { descortezadoId: bid } })
      await tx.descortezado.delete({ where: { id: bid } })
    })
    if (prev) await recalcStockCanchaForDates([prev.fecha])
  })
  rev()
}
