/**
 * Regla de negocio: al emitir un nuevo QR de producción, el código físico anterior debe quedar
 * inhabilitado (estado inactivo), sin importar si el paquete anterior nació en aserradero,
 * re-aserrío o remanufactura. No se alteran paquetes ya marcados en salida / vendido / anulado.
 */
import type { Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { PAQUETE_ESTADO_SALIDA } from '@/lib/salida-constants'

function esEstadoDeSalidaOAnulado(estado: string | null | undefined): boolean {
  const e = (estado || '').toLowerCase()
  return e === PAQUETE_ESTADO_SALIDA || e === 'vendido' || e === 'anulado'
}

/** Un solo paquete (p. ej. botón “deshabilitar” en UI). */
export async function inactivarUnPaqueteSiPermitido(
  tipo: 'aserrio' | 'reaserrio' | 'remanufactura',
  id: bigint
): Promise<void> {
  if (tipo === 'aserrio') {
    const p = await prisma.aserrioPaquete.findUnique({ where: { id }, select: { estado: true } })
    if (!p || esEstadoDeSalidaOAnulado(p.estado)) return
    await prisma.aserrioPaquete.update({ where: { id }, data: { estado: 'inactivo' } })
    return
  }
  if (tipo === 'reaserrio') {
    const p = await prisma.reaserrioPaquete.findUnique({ where: { id }, select: { estado: true } })
    if (!p || esEstadoDeSalidaOAnulado(p.estado)) return
    await prisma.reaserrioPaquete.update({ where: { id }, data: { estado: 'inactivo' } })
    return
  }
  const p = await prisma.remanufacturaPaquete.findUnique({ where: { id }, select: { estado: true } })
  if (!p || esEstadoDeSalidaOAnulado(p.estado)) return
  await prisma.remanufacturaPaquete.update({ where: { id }, data: { estado: 'inactivo' } })
}

/** Antes de crear un nuevo paquete en un registro de producción, inactiva otros QR del mismo registro. */
export async function inactivarPaquetesActivosDelMismoRegistroProduccion(
  tipo: 'aserrio' | 'reaserrio' | 'remanufactura',
  registroId: bigint,
  /** Pasar el `tx` de `prisma.$transaction` para que la inactivación sea atómica con la creación. */
  db: PrismaClient | Prisma.TransactionClient = prisma
): Promise<void> {
  if (tipo === 'aserrio') {
    const rows = await db.aserrioPaquete.findMany({
      where: { aserrioId: registroId },
      select: { id: true, estado: true },
    })
    const ids = rows.filter((r) => !esEstadoDeSalidaOAnulado(r.estado)).map((r) => r.id)
    if (ids.length === 0) return
    await db.aserrioPaquete.updateMany({
      where: { id: { in: ids } },
      data: { estado: 'inactivo' },
    })
    return
  }
  if (tipo === 'reaserrio') {
    const rows = await db.reaserrioPaquete.findMany({
      where: { reaserrioId: registroId },
      select: { id: true, estado: true },
    })
    const ids = rows.filter((r) => !esEstadoDeSalidaOAnulado(r.estado)).map((r) => r.id)
    if (ids.length === 0) return
    await db.reaserrioPaquete.updateMany({
      where: { id: { in: ids } },
      data: { estado: 'inactivo' },
    })
    return
  }
  const rows = await db.remanufacturaPaquete.findMany({
    where: { remanufacturaId: registroId },
    select: { id: true, estado: true },
  })
  const ids = rows.filter((r) => !esEstadoDeSalidaOAnulado(r.estado)).map((r) => r.id)
  if (ids.length === 0) return
  await db.remanufacturaPaquete.updateMany({
    where: { id: { in: ids } },
    data: { estado: 'inactivo' },
  })
}
