'use server'

import { z } from 'zod'
import { withActionErrors } from '@/lib/action-errors'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAdmin, requireCanEdit } from '@/lib/server/auth-guard'
import { parseFechaISO, parseId, zodMessage } from '@/lib/validation'

const idStr = z.string().regex(/^\d+$/, 'ID inválido').max(19, 'ID inválido')
const idOpt = z.union([idStr, z.literal('')]).nullish()
const piezasNum = z.number().finite('Cantidad de piezas no válida')

const lineaSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('qr'),
    codigoQr: z.string().max(300, 'Código QR demasiado largo'),
    origenPaquete: z.enum(['aserradero', 're_aserrío', 'remanufactura']),
    productoId: idStr,
    cantidadPiezas: piezasNum,
    aserrioPaqueteId: idOpt,
    reaserrioPaqueteId: idOpt,
    remanufacturaPaqueteId: idOpt,
  }),
  z.object({
    tipo: z.literal('manual'),
    productoId: idStr,
    cantidadPiezas: piezasNum,
  }),
])
const lineasSchema = z.array(lineaSchema).max(2000, 'Demasiadas líneas')

function parseLineas(raw: unknown): LineaInput[] {
  const r = lineasSchema.safeParse(raw)
  if (!r.success) throw new Error(zodMessage(r.error, 'Líneas de inventario no válidas'))
  return r.data as LineaInput[]
}

function revalidateInventario() {
  revalidatePath('/dashboard/inventario')
  revalidatePath('/dashboard/inventario/sectores')
  revalidatePath('/dashboard/inventario/stock-paquetes')
}

function revalidateInventarioToma(tomaId: string) {
  revalidateInventario()
  revalidatePath(`/dashboard/inventario/stock-paquetes/${tomaId}`)
  revalidatePath(`/dashboard/inventario/stock-paquetes/${tomaId}/editar`)
}

type LineaInput =
  | {
      tipo: 'qr'
      codigoQr: string
      origenPaquete: 'aserradero' | 're_aserrío' | 'remanufactura'
      productoId: string
      cantidadPiezas: number
      aserrioPaqueteId?: string | null
      reaserrioPaqueteId?: string | null
      remanufacturaPaqueteId?: string | null
    }
  | { tipo: 'manual'; productoId: string; cantidadPiezas: number }

function buildConsolidadoMap(lineas: LineaInput[]) {
  const piezasPorProducto = new Map<string, number>()
  for (const ln of lineas) {
    const pid = ln.productoId
    const piezas = Math.trunc(ln.cantidadPiezas)
    if (!pid) throw new Error('Producto requerido')
    if (!Number.isFinite(piezas) || piezas <= 0) throw new Error('Cantidad de piezas no válida')
    piezasPorProducto.set(pid, (piezasPorProducto.get(pid) ?? 0) + piezas)
  }
  return piezasPorProducto
}

function lineasToCreateMany(tomaId: bigint, lineas: LineaInput[]) {
  return lineas.map((ln) => {
    if (ln.tipo === 'manual') {
      return {
        tomaId,
        tipo: 'manual',
        productoId: BigInt(ln.productoId),
        cantidadPiezas: Math.trunc(ln.cantidadPiezas),
      }
    }
    return {
      tomaId,
      tipo: 'qr',
      productoId: BigInt(ln.productoId),
      cantidadPiezas: Math.trunc(ln.cantidadPiezas),
      codigoQr: ln.codigoQr.trim(),
      origenPaquete: ln.origenPaquete,
      aserrioPaqueteId: ln.aserrioPaqueteId ? BigInt(ln.aserrioPaqueteId) : null,
      reaserrioPaqueteId: ln.reaserrioPaqueteId ? BigInt(ln.reaserrioPaqueteId) : null,
      remanufacturaPaqueteId: ln.remanufacturaPaqueteId ? BigInt(ln.remanufacturaPaqueteId) : null,
    }
  })
}

export async function upsertInventarioSector(data: { id?: string; nombre: string; activo?: boolean }) {
  await requireAdmin()
  const nombre = (data.nombre ?? '').trim()
  if (!nombre) throw new Error('Nombre requerido')
  if (nombre.length > 120) throw new Error('Nombre demasiado largo')

  if (data.id) {
    await prisma.inventarioSector.update({
      where: { id: parseId(data.id, 'Sector') },
      data: { nombre, activo: data.activo ?? true },
    })
  } else {
    await prisma.inventarioSector.create({ data: { nombre, activo: data.activo ?? true } })
  }
  revalidateInventario()
}

export async function deleteInventarioSector(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () =>
    prisma.inventarioSector.delete({ where: { id: parseId(id, 'Sector') } })
  )
  revalidateInventario()
}

export async function upsertInventarioSubsector(data: {
  id?: string
  sectorId: string
  nombre: string
  activo?: boolean
}) {
  await requireAdmin()
  const nombre = (data.nombre ?? '').trim()
  if (!nombre) throw new Error('Nombre requerido')
  if (nombre.length > 120) throw new Error('Nombre demasiado largo')
  const sectorId = parseId(data.sectorId, 'Sector')

  if (data.id) {
    await prisma.inventarioSubsector.update({
      where: { id: parseId(data.id, 'Subsector') },
      data: { nombre, activo: data.activo ?? true, sectorId },
    })
  } else {
    await prisma.inventarioSubsector.create({
      data: { nombre, activo: data.activo ?? true, sectorId },
    })
  }
  revalidateInventario()
}

export async function deleteInventarioSubsector(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () =>
    prisma.inventarioSubsector.delete({ where: { id: parseId(id, 'Subsector') } })
  )
  revalidateInventario()
}

export async function guardarInventarioToma(data: {
  sectorId: string
  subsectorId: string
  fechaInventario: string
  responsableNombre: string
  lineas: LineaInput[]
}) {
  const { userId } = await requireCanEdit()

  const responsableNombre = (data.responsableNombre ?? '').trim()
  if (!responsableNombre) throw new Error('Indique el responsable')
  if (responsableNombre.length > 120) throw new Error('Nombre de responsable demasiado largo')

  const sectorId = parseId(data.sectorId, 'Sector')
  const subsectorId = parseId(data.subsectorId, 'Subsector')
  const fecha = new Date(parseFechaISO(data.fechaInventario))

  const lineas = parseLineas(data.lineas)
  if (!lineas.length) throw new Error('Agregue al menos una línea')

  const piezasPorProducto = buildConsolidadoMap(lineas)

  const toma = await prisma.$transaction(async (tx) => {
    const t = await tx.inventarioToma.create({
      data: {
        sectorId,
        subsectorId,
        fechaInventario: fecha,
        responsableNombre,
        usuarioId: userId,
      },
    })

    await tx.inventarioTomaLinea.createMany({
      data: lineasToCreateMany(t.id, lineas),
    })

    await tx.inventarioTomaConsolidado.createMany({
      data: Array.from(piezasPorProducto.entries()).map(([productoId, piezasTotales]) => ({
        tomaId: t.id,
        productoId: BigInt(productoId),
        piezasTotales,
      })),
    })

    return t
  })

  revalidateInventario()
  return { id: String(toma.id) }
}

export async function actualizarInventarioToma(data: {
  tomaId: string
  fechaInventario: string
  responsableNombre: string
  lineas: LineaInput[]
}) {
  await requireCanEdit()

  const responsableNombre = (data.responsableNombre ?? '').trim()
  if (!responsableNombre) throw new Error('Indique el responsable')
  if (responsableNombre.length > 120) throw new Error('Nombre de responsable demasiado largo')

  const fecha = new Date(parseFechaISO(data.fechaInventario))

  const lineas = parseLineas(data.lineas)
  if (!lineas.length) throw new Error('Agregue al menos una línea')

  const tomaId = parseId(data.tomaId, 'Toma de inventario')
  const existing = await prisma.inventarioToma.findUnique({
    where: { id: tomaId },
    select: { id: true },
  })
  if (!existing) throw new Error('Toma de inventario no encontrada')

  const piezasPorProducto = buildConsolidadoMap(lineas)

  await prisma.$transaction(async (tx) => {
    await tx.inventarioToma.update({
      where: { id: tomaId },
      data: { fechaInventario: fecha, responsableNombre },
    })
    await tx.inventarioTomaLinea.deleteMany({ where: { tomaId } })
    await tx.inventarioTomaConsolidado.deleteMany({ where: { tomaId } })
    await tx.inventarioTomaLinea.createMany({
      data: lineasToCreateMany(tomaId, lineas),
    })
    await tx.inventarioTomaConsolidado.createMany({
      data: Array.from(piezasPorProducto.entries()).map(([productoId, piezasTotales]) => ({
        tomaId,
        productoId: BigInt(productoId),
        piezasTotales,
      })),
    })
  })

  revalidateInventarioToma(data.tomaId)
  return { id: data.tomaId }
}

