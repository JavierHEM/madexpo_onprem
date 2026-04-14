'use server'

import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

function revalidateInventario() {
  revalidatePath('/dashboard/inventario')
  revalidatePath('/dashboard/inventario/sectores')
  revalidatePath('/dashboard/inventario/stock-paquetes')
}

async function requireUser() {
  const session = await getServerSession(authOptions)
  const uid = session?.user?.id
  if (!uid) throw new Error('No autenticado')
  return { session, userId: uid }
}

export async function upsertInventarioSector(data: { id?: string; nombre: string; activo?: boolean }) {
  await requireUser()
  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('Nombre requerido')

  if (data.id) {
    await prisma.inventarioSector.update({
      where: { id: BigInt(data.id) },
      data: { nombre, activo: data.activo ?? true },
    })
  } else {
    await prisma.inventarioSector.create({ data: { nombre, activo: data.activo ?? true } })
  }
  revalidateInventario()
}

export async function deleteInventarioSector(id: string) {
  await requireUser()
  await prisma.inventarioSector.delete({ where: { id: BigInt(id) } })
  revalidateInventario()
}

export async function upsertInventarioSubsector(data: {
  id?: string
  sectorId: string
  nombre: string
  activo?: boolean
}) {
  await requireUser()
  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('Nombre requerido')
  const sectorId = BigInt(data.sectorId)

  if (data.id) {
    await prisma.inventarioSubsector.update({
      where: { id: BigInt(data.id) },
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
  await requireUser()
  await prisma.inventarioSubsector.delete({ where: { id: BigInt(id) } })
  revalidateInventario()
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

export async function guardarInventarioToma(data: {
  sectorId: string
  subsectorId: string
  fechaInventario: string
  responsableNombre: string
  lineas: LineaInput[]
}) {
  const { userId } = await requireUser()

  const responsableNombre = data.responsableNombre.trim()
  if (!responsableNombre) throw new Error('Indique el responsable')

  const fecha = new Date(data.fechaInventario)
  if (Number.isNaN(fecha.getTime())) throw new Error('Fecha no válida')

  if (!data.lineas.length) throw new Error('Agregue al menos una línea')

  // Validación y consolidado en memoria (por productoId).
  const piezasPorProducto = new Map<string, number>()
  for (const ln of data.lineas) {
    const pid = ln.productoId
    const piezas = Math.trunc(ln.cantidadPiezas)
    if (!pid) throw new Error('Producto requerido')
    if (!Number.isFinite(piezas) || piezas <= 0) throw new Error('Cantidad de piezas no válida')
    piezasPorProducto.set(pid, (piezasPorProducto.get(pid) ?? 0) + piezas)
  }

  const toma = await prisma.$transaction(async (tx) => {
    const t = await tx.inventarioToma.create({
      data: {
        sectorId: BigInt(data.sectorId),
        subsectorId: BigInt(data.subsectorId),
        fechaInventario: fecha,
        responsableNombre,
        usuarioId: userId,
      },
    })

    await tx.inventarioTomaLinea.createMany({
      data: data.lineas.map((ln) => {
        if (ln.tipo === 'manual') {
          return {
            tomaId: t.id,
            tipo: 'manual',
            productoId: BigInt(ln.productoId),
            cantidadPiezas: Math.trunc(ln.cantidadPiezas),
          }
        }
        return {
          tomaId: t.id,
          tipo: 'qr',
          productoId: BigInt(ln.productoId),
          cantidadPiezas: Math.trunc(ln.cantidadPiezas),
          codigoQr: ln.codigoQr.trim(),
          origenPaquete: ln.origenPaquete,
          aserrioPaqueteId: ln.aserrioPaqueteId ? BigInt(ln.aserrioPaqueteId) : null,
          reaserrioPaqueteId: ln.reaserrioPaqueteId ? BigInt(ln.reaserrioPaqueteId) : null,
          remanufacturaPaqueteId: ln.remanufacturaPaqueteId ? BigInt(ln.remanufacturaPaqueteId) : null,
        }
      }),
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

