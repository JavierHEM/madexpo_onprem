'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { parseFechaHora, parseIdOpt, parseId, parseTextoOpt } from '@/lib/validation'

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
  const inicio = parseFechaHora(data.fechaInicio, 'Fecha de inicio')
  const fin = data.fechaFin?.trim() ? parseFechaHora(data.fechaFin, 'Fecha de fin') : null
  if (fin && fin < inicio) throw new Error('La fecha de fin debe ser posterior al inicio')

  const row = {
    maquinaId: parseIdOpt(data.maquinaId, 'Máquina'),
    fechaInicio: inicio,
    fechaFin: fin,
    produccionM2PorHora: parseNum(data.produccionM2PorHora),
    m3Perdidos: parseNum(data.m3Perdidos),
    motivo: parseTextoOpt(data.motivo, 'Motivo', 200),
    observaciones: parseTextoOpt(data.observaciones, 'Observaciones', 1000),
    usuarioId: userId,
  }

  if (data.id) {
    await prisma.tiempoMuerto.update({
      where: { id: parseId(data.id, 'Registro') },
      data: row,
    })
  } else {
    await prisma.tiempoMuerto.create({ data: row })
  }
  rev()
}

export async function deleteTiempoMuerto(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', () => prisma.tiempoMuerto.delete({ where: { id: parseId(id, 'Registro') } }))
  rev()
}
