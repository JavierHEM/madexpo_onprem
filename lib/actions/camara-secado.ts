'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAuth, requireCanEdit } from '@/lib/server/auth-guard'
import { parseFechaISO, parseId, parseIds, zodMessage } from '@/lib/validation'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'

function rev() {
  revalidatePath('/dashboard/camara-secado/consumo')
  revalidatePath('/dashboard/camara-secado/produccion')
}

export type LookupCamaraOk = {
  ok: true
  paquete: {
    id: string
    etiqueta: string
    codigoQr: string
    cantidadPiezas: number
    mts3: string
    productoNombre: string | null
  }
}

export type LookupCamaraErr = { ok: false; error: string }

export async function lookupPaqueteCamaraSecado(raw: string): Promise<LookupCamaraOk | LookupCamaraErr> {
  await requireAuth()
  if (typeof raw !== 'string') return { ok: false, error: 'Ingrese un código' }
  const codigo = raw.trim().slice(0, 200)
  if (!codigo) return { ok: false, error: 'Ingrese un código' }

  const include = { aserrioDetalle: { include: { producto: true } } } as const

  let pak = await prisma.aserrioPaquete.findFirst({
    where: { OR: [{ codigoQr: codigo }, { etiqueta: codigo }] },
    include,
  })
  if (!pak && codigo.length >= 6) {
    pak = await prisma.aserrioPaquete.findFirst({
      where: { codigoQr: { contains: codigo } },
      include,
    })
  }
  if (!pak) return { ok: false, error: 'Paquete no encontrado' }
  if (pak.estado === 'inactivo') return { ok: false, error: 'Paquete inactivo' }

  const enCamara = await prisma.camaraSecado.findFirst({
    where: { paqueteId: pak.id, estado: 'en_proceso' },
  })
  if (enCamara) return { ok: false, error: 'Este paquete ya está en cámara de secado (en proceso)' }

  const m3 = m3DesdePaquete(pak)
  return {
    ok: true,
    paquete: {
      id: pak.id.toString(),
      etiqueta: pak.etiqueta,
      codigoQr: pak.codigoQr,
      cantidadPiezas: pak.cantidadPiezas,
      mts3: String(m3),
      productoNombre: pak.aserrioDetalle?.producto?.nombre ?? null,
    },
  }
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d
}

const ingresoSchema = z.object({
  fechaIngreso: z.string(),
  diasProgramados: z.number().finite(),
  observaciones: z.string().max(1000, 'Observaciones demasiado largas').optional(),
  paqueteIds: z.array(z.string()).max(500, 'Demasiados paquetes'),
})

export async function saveCamaraSecadoIngreso(data: {
  fechaIngreso: string
  diasProgramados: number
  observaciones?: string
  paqueteIds: string[]
}) {
  const { userId } = await requireCanEdit()
  const parsed = ingresoSchema.safeParse(data)
  if (!parsed.success) throw new Error(zodMessage(parsed.error))
  const input = parsed.data
  const fechaISO = parseFechaISO(input.fechaIngreso, 'Fecha de ingreso')
  const ids = Array.from(new Set(input.paqueteIds.map((x) => x.trim()).filter(Boolean)))
  if (ids.length === 0) throw new Error('Agregue al menos un paquete')
  const idsBig = parseIds(ids, 'Paquete')
  const dias = Math.max(0, Math.floor(Number(input.diasProgramados)))
  const fechaBase = new Date(fechaISO + 'T12:00:00')
  const fechaEstimada = addDays(fechaBase, dias)

  await prisma.$transaction(async (tx) => {
    const paquetes = await tx.aserrioPaquete.findMany({
      where: { id: { in: idsBig } },
    })
    if (paquetes.length !== ids.length) throw new Error('Algún paquete no existe')

    for (const p of paquetes) {
      if (p.estado === 'inactivo') throw new Error(`Paquete ${p.codigoQr} está inactivo`)
      const enCamara = await tx.camaraSecado.findFirst({
        where: { paqueteId: p.id, estado: 'en_proceso' },
      })
      if (enCamara) throw new Error(`El paquete ${p.codigoQr} ya está en cámara`)
    }

    await tx.camaraSecado.createMany({
      data: paquetes.map((p) => ({
        paqueteId: p.id,
        fechaIngreso: fechaBase,
        fechaSalidaEstimada: fechaEstimada,
        diasProgramados: dias,
        usuarioId: userId,
        observaciones: input.observaciones?.trim() || null,
        estado: 'en_proceso',
      })),
    })
  })
  rev()
}

export async function registrarSalidaCamaraSecado(data: { id: string; fechaSalidaReal: string }) {
  await requireCanEdit()
  const id = parseId(data.id, 'Registro')
  const salidaISO = parseFechaISO(data.fechaSalidaReal, 'Fecha de salida')
  const row = await prisma.camaraSecado.findUnique({ where: { id } })
  if (!row) throw new Error('Registro no encontrado')
  if (row.estado !== 'en_proceso') throw new Error('El paquete ya no está en proceso')

  const salida = new Date(salidaISO + 'T12:00:00')
  const ingreso = new Date(row.fechaIngreso)
  const diasReales = Math.max(
    0,
    Math.round((salida.getTime() - ingreso.getTime()) / (1000 * 60 * 60 * 24))
  )

  await prisma.camaraSecado.update({
    where: { id },
    data: {
      fechaSalidaReal: salida,
      diasReales,
      estado: 'completado',
    },
  })
  rev()
}

export async function deleteCamaraSecado(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', () => prisma.camaraSecado.delete({ where: { id: parseId(id, 'Registro') } }))
  rev()
}
