'use server'

import { z } from 'zod'
import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { parseFechaISO, parseId, parseIdInt, zodMessage } from '@/lib/validation'
import {
  recalcStockCanchaForDates,
  revalidateStockCanchaPath,
} from '@/lib/server/stock-cancha'

function rev() {
  revalidatePath('/dashboard/recepcion')
  revalidatePath('/dashboard/reportes/recepcion/valorizado')
  revalidateStockCanchaPath()
}

const clpSchema = z.number().finite().min(0, 'El monto no puede ser negativo')
const extrasSchema = z
  .array(
    z.object({
      concepto: z.string().trim().min(1, 'Indique el concepto del extra').max(120),
      monto: clpSchema,
    })
  )
  .max(30)

export type RecepcionDetalleInput = {
  trozoId: string
  cantidad: number
  cantidadRechazo: number
  mts3: string
  mts3Rechazo: string
}

const detalleSchema = z.object({
  trozoId: z.string().regex(/^\d+$/, 'Trozo inválido').max(19, 'Trozo inválido'),
  cantidad: z.number().int('Cantidad no válida'),
  cantidadRechazo: z.number().int('Cantidad de rechazo no válida'),
  mts3: z.string().max(30, 'Valor m³ no válido'),
  mts3Rechazo: z.string().max(30, 'Valor m³ de rechazo no válido'),
})

const saveSchema = z.object({
  id: z.string().optional(),
  numeroGuia: z.string().max(60, 'N° de guía demasiado largo'),
  fecha: z.string(),
  proveedorId: z.string(),
  predioId: z.string(),
  patente: z.string().max(30, 'Patente demasiado larga').optional(),
  chofer: z.string().max(120, 'Nombre de chofer demasiado largo').optional(),
  tipoMadera: z.string().max(120, 'Tipo de madera demasiado largo').optional(),
  observaciones: z.string().max(1000, 'Observaciones demasiado largas').optional(),
  detalles: z.array(detalleSchema).max(500, 'Demasiadas líneas de detalle'),
})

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
  montoBono?: number
  montoFlete?: number
  extras?: { concepto: string; monto: number }[]
  detalles: RecepcionDetalleInput[]
}) {
  const { userId } = await requireCanEdit()
  const montos = z
    .object({
      montoBono: clpSchema,
      montoFlete: clpSchema,
      extras: extrasSchema,
    })
    .safeParse({
      montoBono: data.montoBono ?? 0,
      montoFlete: data.montoFlete ?? 0,
      extras: data.extras ?? [],
    })
  if (!montos.success) {
    throw new Error(montos.error.issues[0]?.message ?? 'Montos inválidos')
  }
  const parsed = saveSchema.safeParse(data)
  if (!parsed.success) throw new Error(zodMessage(parsed.error))
  const input = parsed.data
  const proveedorId = parseId(input.proveedorId, 'Proveedor')
  const predioId = parseId(input.predioId, 'Predio')
  const fechaISO = parseFechaISO(input.fecha)
  const fecha = new Date(fechaISO + 'T12:00:00')
  const detalles = input.detalles
  let cantidadM3 = 0
  for (const d of detalles) {
    cantidadM3 += parseFloat(d.mts3.replace(',', '.')) || 0
    cantidadM3 += parseFloat(d.mts3Rechazo.replace(',', '.')) || 0
  }

  // Foto del rol/certificación: siempre desde la BD, nunca desde el cliente.
  const predio = await prisma.predio.findUnique({
    where: { id: predioId },
    select: { rol: true, certificacion: true },
  })
  if (!predio) throw new Error('Predio no encontrado')

  const header = {
    numeroGuia: input.numeroGuia.trim(),
    fecha,
    proveedorId,
    predioId,
    predioRol: predio.rol,
    predioCertificacion: predio.certificacion,
    patente: input.patente?.trim() || null,
    chofer: input.chofer?.trim() || null,
    tipoMadera: input.tipoMadera?.trim() || null,
    observaciones: input.observaciones?.trim() || null,
    cantidadM3: String(cantidadM3),
    montoBono: montos.data.montoBono,
    montoFlete: montos.data.montoFlete,
    usuarioId: userId,
  }
  const detalleRows = (recepcionId: number) =>
    detalles
      .filter((d) => d.cantidad > 0 || d.cantidadRechazo > 0)
      .map((d) => ({
        recepcionId,
        trozoId: BigInt(d.trozoId),
        cantidad: d.cantidad,
        cantidadRechazo: d.cantidadRechazo,
        mts3: d.mts3.replace(',', '.'),
        mts3Rechazo: d.mts3Rechazo.replace(',', '.'),
      }))
  const extraRows = (recepcionId: number) =>
    montos.data.extras.map((e) => ({ recepcionId, concepto: e.concepto, monto: e.monto }))

  if (input.id) {
    const id = parseIdInt(input.id, 'Recepción')
    const prev = await prisma.recepcion.findUnique({ where: { id }, select: { fecha: true } })
    await prisma.$transaction(async (tx) => {
      await tx.recepcion.update({ where: { id }, data: header })
      await tx.recepcionDetalle.deleteMany({ where: { recepcionId: id } })
      const rows = detalleRows(id)
      if (rows.length > 0) await tx.recepcionDetalle.createMany({ data: rows })
      await tx.recepcionExtra.deleteMany({ where: { recepcionId: id } })
      if (montos.data.extras.length > 0) {
        await tx.recepcionExtra.createMany({ data: extraRows(id) })
      }
    })
    await recalcStockCanchaForDates([prev?.fecha, fechaISO])
  } else {
    await prisma.$transaction(async (tx) => {
      const r = await tx.recepcion.create({ data: header })
      const rows = detalleRows(r.id)
      if (rows.length > 0) await tx.recepcionDetalle.createMany({ data: rows })
      if (montos.data.extras.length > 0) {
        await tx.recepcionExtra.createMany({ data: extraRows(r.id) })
      }
    })
    await recalcStockCanchaForDates([fechaISO])
  }
  rev()
}

export async function deleteRecepcion(id: string) {
  await requireCanEdit()
  const rid = parseIdInt(id, 'Recepción')
  const prev = await prisma.recepcion.findUnique({ where: { id: rid }, select: { fecha: true } })
  await withActionErrors('delete', () => prisma.recepcion.delete({ where: { id: rid } }))
  if (prev) await recalcStockCanchaForDates([prev.fecha])
  rev()
}
