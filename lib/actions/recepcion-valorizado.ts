'use server'

import { z } from 'zod'
import { getActionErrorMessage } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { requireReportes } from '@/lib/server/auth-guard'
import { precioPactadoEn } from '@/lib/precio-pactado'
import {
  buildRecepcionValorizadoReport,
  type ValorizadoReport,
} from '@/lib/recepcion-valorizado-report'

const periodoSchema = z.object({
  proveedorId: z.string().regex(/^\d+$/, 'Proveedor inválido'),
  anio: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
})

export type RecepcionValorizadoResult = { data: ValorizadoReport } | { error: string }

function monthRange(anio: number, mes: number): { gte: Date; lte: Date } {
  const mm = String(mes).padStart(2, '0')
  const last = new Date(anio, mes, 0).getDate()
  const dd = String(last).padStart(2, '0')
  return {
    gte: new Date(`${anio}-${mm}-01T12:00:00`),
    lte: new Date(`${anio}-${mm}-${dd}T12:00:00`),
  }
}

export async function getRecepcionValorizado(input: {
  proveedorId: string
  anio: number
  mes: number
}): Promise<RecepcionValorizadoResult> {
  try {
    await requireReportes()
    const parsed = periodoSchema.safeParse(input)
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
    }

    const { proveedorId, anio, mes } = parsed.data
    const proveedor = await prisma.proveedor.findUnique({
      where: { id: BigInt(proveedorId) },
      select: {
        id: true,
        nombre: true,
        rut: true,
        preciosPactados: {
          select: { precioM3Jas: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    })
    if (!proveedor) return { error: 'Proveedor no encontrado' }

    const historial = proveedor.preciosPactados.map((p) => ({
      createdAt: p.createdAt,
      precioM3Jas: Number(p.precioM3Jas),
    }))
    const { gte, lte } = monthRange(anio, mes)
    const recepciones = await prisma.recepcion.findMany({
      where: { proveedorId: proveedor.id, fecha: { gte, lte } },
      select: {
        fecha: true,
        predioId: true,
        montoBono: true,
        montoFlete: true,
        predio: { select: { nombre: true, rol: true } },
        extras: { select: { concepto: true, monto: true } },
        detalles: {
          select: {
            cantidad: true,
            mts3: true,
            trozo: { select: { medida: true } },
          },
        },
      },
    })

    return {
      data: buildRecepcionValorizadoReport({
        anio,
        mes,
        proveedorId: String(proveedor.id),
        proveedorNombre: proveedor.nombre,
        proveedorRut: proveedor.rut,
        recepciones: recepciones.map((r) => ({
          predioId: r.predioId != null ? String(r.predioId) : null,
          predioNombre: r.predio?.nombre ?? null,
          predioRol: r.predio?.rol ?? null,
          montoBono: Number(r.montoBono),
          montoFlete: Number(r.montoFlete),
          precioM3Jas: precioPactadoEn(historial, new Date(r.fecha)),
          extras: r.extras.map((e) => ({ concepto: e.concepto, monto: Number(e.monto) })),
          detalles: r.detalles.map((d) => ({
            medida: d.trozo?.medida ?? '—',
            cantidad: d.cantidad,
            mts3: Number(d.mts3),
          })),
        })),
      }),
    }
  } catch (error) {
    return { error: getActionErrorMessage(error, { fallback: 'No se pudo cargar la valorización' }) }
  }
}
