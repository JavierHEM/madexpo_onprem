'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'

function rev() {
  revalidatePath('/dashboard/tiempos-muertos')
}

function parseNum(raw: string): string {
  const n = parseFloat(String(raw).replace(',', '.'))
  if (Number.isNaN(n)) return '0'
  return String(n)
}

export async function upsertTiempoMuerto(data: {
  id?: string
  maquinaId?: string | null
  fechaInicio: string
  fechaFin?: string | null
  produccionM2PorHora: string
  m3Perdidos: string
  motivo?: string | null
  observaciones?: string | null
}) {
  const { userId } = await requireCanEdit()
  const inicio = new Date(data.fechaInicio)
  if (Number.isNaN(inicio.getTime())) throw new Error('Fecha de inicio inválida')
  const fin = data.fechaFin?.trim() ? new Date(data.fechaFin) : null
  if (fin && Number.isNaN(fin.getTime())) throw new Error('Fecha de fin inválida')
  if (fin && fin < inicio) throw new Error('La fecha de fin debe ser posterior al inicio')

  const row = {
    maquinaId: data.maquinaId ? BigInt(data.maquinaId) : null,
    fechaInicio: inicio,
    fechaFin: fin,
    produccionM2PorHora: parseNum(data.produccionM2PorHora),
    m3Perdidos: parseNum(data.m3Perdidos),
    motivo: data.motivo?.trim() || null,
    observaciones: data.observaciones?.trim() || null,
    usuarioId: userId,
  }

  if (data.id) {
    await prisma.tiempoMuerto.update({
      where: { id: BigInt(data.id) },
      data: row,
    })
  } else {
    await prisma.tiempoMuerto.create({ data: row })
  }
  rev()
}

export async function deleteTiempoMuerto(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', () => prisma.tiempoMuerto.delete({ where: { id: BigInt(id) } }))
  rev()
}
