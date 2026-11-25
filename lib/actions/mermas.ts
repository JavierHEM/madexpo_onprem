'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireAuth, requireCanEdit } from '@/lib/server/auth-guard'
import { toPlain } from '@/lib/json'
import { parseFechaISO, parseId, parseIdOpt } from '@/lib/validation'

function rev() {
  revalidatePath('/dashboard/mermas')
}

function parseNum(raw: string): string {
  const n = parseFloat(String(raw).replace(',', '.'))
  if (Number.isNaN(n)) return '0'
  return String(n)
}

function parseDateOnly(raw: string): Date {
  if (typeof raw !== 'string') throw new Error('Fecha inválida')
  const s = parseFechaISO(raw.trim().slice(0, 10))
  return new Date(`${s}T12:00:00`)
}

function monthBounds(fechaISO: string): { start: Date; end: Date } {
  const [y, m] = fechaISO.slice(0, 10).split('-').map(Number)
  const start = new Date(y!, m! - 1, 1, 12, 0, 0)
  const end = new Date(y!, m!, 0, 12, 0, 0)
  return { start, end }
}

export async function listCentrosCostoForMerma(): Promise<
  { id: string; codigo: string; nombre: string; label: string }[]
> {
  await requireAuth()
  const rows = await prisma.centroCosto.findMany({ orderBy: { nombre: 'asc' } })
  return (toPlain(rows) as Array<{ id: string; codigo: string; nombre: string }>).map((c) => ({
    id: String(c.id),
    codigo: c.codigo,
    nombre: c.nombre,
    label: `${c.codigo} — ${c.nombre}`,
  }))
}

export async function getMermaTotales(filters: {
  fecha: string
  maquinaId?: string | null
  centroCostoId?: string | null
  excludeId?: string | null
}): Promise<{ totalDia: string; totalMes: string }> {
  await requireAuth()
  const fecha = parseDateOnly(filters.fecha)
  const { start, end } = monthBounds(filters.fecha)
  const maquinaId = parseIdOpt(filters.maquinaId, 'Máquina')
  const centroCostoId = parseIdOpt(filters.centroCostoId, 'Centro de costo')
  const excludeId = parseIdOpt(filters.excludeId, 'Registro')

  const baseWhere = {
    ...(maquinaId ? { maquinaId } : {}),
    ...(centroCostoId ? { centroCostoId } : {}),
    ...(excludeId ? { id: { not: excludeId } } : {}),
  }

  const [diaAgg, mesAgg] = await Promise.all([
    prisma.merma.aggregate({
      where: { ...baseWhere, fecha },
      _sum: { totalM3: true },
    }),
    prisma.merma.aggregate({
      where: {
        ...baseWhere,
        fecha: { gte: start, lte: end },
      },
      _sum: { totalM3: true },
    }),
  ])

  return {
    totalDia: String(diaAgg._sum.totalM3 ?? 0),
    totalMes: String(mesAgg._sum.totalM3 ?? 0),
  }
}

export async function upsertMerma(data: {
  id?: string
  centroCostoId?: string | null
  maquinaId?: string | null
  fecha: string
  totalM3: string
}) {
  const { userId } = await requireCanEdit()
  const fecha = parseDateOnly(data.fecha)
  const totalM3 = parseNum(data.totalM3)
  const totalNum = parseFloat(totalM3)
  if (totalNum < 0) throw new Error('El total m³ merma no puede ser negativo')
  if (!data.centroCostoId) throw new Error('Seleccione un centro de costo')
  if (!data.maquinaId) throw new Error('Seleccione una máquina')

  const row = {
    centroCostoId: parseId(data.centroCostoId, 'Centro de costo'),
    maquinaId: parseId(data.maquinaId, 'Máquina'),
    fecha,
    totalM3,
    usuarioId: userId,
  }

  if (data.id) {
    await prisma.merma.update({
      where: { id: parseId(data.id, 'Registro') },
      data: row,
    })
  } else {
    await prisma.merma.create({ data: row })
  }
  rev()
}

export async function deleteMerma(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', () => prisma.merma.delete({ where: { id: parseId(id, 'Registro') } }))
  rev()
}
