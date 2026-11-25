'use server'

import { z } from 'zod'
import { withActionErrors } from '@/lib/action-errors'
import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PAQUETE_ESTADO_SALIDA, SALIDA_DOC_ESTADO, SALIDA_TIPO, type SalidaTipoKey } from '@/lib/salida-constants'
import { canEditData } from '@/lib/roles'
import { resolvePaqueteParaSalida } from '@/lib/resolve-paquete-salida'
import { allocNextSalidaNumeroDocumento } from '@/lib/server/salida-numero-documento'
import { parseFechaHora, parseId, zodMessage } from '@/lib/validation'

const updateDraftSchema = z.object({
  id: z.string(),
  fechaHora: z.string(),
  cliente: z.string().max(200, 'La razón social es demasiado larga'),
  tipoSalida: z.string(),
  numeroGuia: z.string().max(60, 'N° de guía demasiado largo').optional(),
  patenteVehiculo: z.string().max(30, 'Patente demasiado larga').optional(),
  chofer: z.string().max(120, 'Nombre de chofer demasiado largo').optional(),
  observaciones: z.string().max(1000, 'Observaciones demasiado largas').optional(),
})

function revalidateVentas() {
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/ventas-salidas')
  revalidatePath('/dashboard/inventario')
}

async function requireUser() {
  const session = await getServerSession(authOptions)
  const uid = session?.user?.id
  if (!uid) throw new Error('No autenticado')
  return { session, userId: uid }
}

async function requireCanEditUser() {
  const auth = await requireUser()
  if (!canEditData(auth.session.user.rolNombre)) {
    throw new Error('Su rol solo permite consultar. No puede modificar datos.')
  }
  return auth
}

async function requireAdmin() {
  const { session, userId } = await requireUser()
  if (!session.user.isAdmin) throw new Error('Solo administradores pueden anular salidas')
  return userId
}

function tiposValidos(t: string): t is SalidaTipoKey {
  return t === SALIDA_TIPO.venta || t === SALIDA_TIPO.traslado || t === SALIDA_TIPO.muestra
}

async function paqueteOcupadoEnOtroBorrador(
  excludeDocId: bigint,
  aserrioId: bigint | null,
  reaserrioId: bigint | null,
  remId: bigint | null
) {
  const base = {
    documento: { estado: SALIDA_DOC_ESTADO.borrador },
    documentoId: { not: excludeDocId },
  }
  if (aserrioId) {
    const x = await prisma.salidaDocumentoLinea.findFirst({
      where: { ...base, aserrioPaqueteId: aserrioId },
    })
    if (x) return 'Este paquete ya está en otro borrador de salida'
  }
  if (reaserrioId) {
    const x = await prisma.salidaDocumentoLinea.findFirst({
      where: { ...base, reaserrioPaqueteId: reaserrioId },
    })
    if (x) return 'Este paquete ya está en otro borrador de salida'
  }
  if (remId) {
    const x = await prisma.salidaDocumentoLinea.findFirst({
      where: { ...base, remanufacturaPaqueteId: remId },
    })
    if (x) return 'Este paquete ya está en otro borrador de salida'
  }
  return null
}

export async function createSalidaDraft() {
  const { userId } = await requireCanEditUser()
  const now = new Date()
  const doc = await prisma.$transaction(async (tx) => {
    const numeroDocumento = await allocNextSalidaNumeroDocumento(tx, now)
    return tx.salidaDocumento.create({
      data: {
        numeroDocumento,
        fechaHora: now,
        cliente: '',
        tipoSalida: SALIDA_TIPO.venta,
        estado: SALIDA_DOC_ESTADO.borrador,
        usuarioId: userId,
      },
    })
  })
  revalidateVentas()
  return { id: String(doc.id), numeroDocumento: doc.numeroDocumento }
}

export async function updateSalidaDraft(data: {
  id: string
  fechaHora: string
  cliente: string
  tipoSalida: string
  numeroGuia?: string
  patenteVehiculo?: string
  chofer?: string
  observaciones?: string
}) {
  await requireCanEditUser()
  const parsed = updateDraftSchema.safeParse(data)
  if (!parsed.success) throw new Error(zodMessage(parsed.error))
  data = parsed.data
  if (!tiposValidos(data.tipoSalida)) throw new Error('Tipo de salida no válido')
  const id = parseId(data.id, 'Documento')
  const doc = await prisma.salidaDocumento.findUnique({ where: { id } })
  if (!doc || doc.estado !== SALIDA_DOC_ESTADO.borrador) throw new Error('Documento no editable')

  const fh = parseFechaHora(data.fechaHora, 'Fecha u hora')
  const cliente = data.cliente.trim()
  if (!cliente) throw new Error('Indique la razón social del cliente / destino')

  await prisma.salidaDocumento.update({
    where: { id },
    data: {
      fechaHora: fh,
      cliente,
      tipoSalida: data.tipoSalida,
      numeroGuia: data.numeroGuia?.trim() || null,
      patenteVehiculo: data.patenteVehiculo?.trim() || null,
      chofer: data.chofer?.trim() || null,
      observaciones: data.observaciones?.trim() || null,
    },
  })
  revalidateVentas()
}

export async function addLineaSalidaDraft(documentoId: string, rawCodigo: string) {
  await requireCanEditUser()
  const docId = parseId(documentoId, 'Documento')
  if (typeof rawCodigo !== 'string' || rawCodigo.length > 500) throw new Error('Código no válido')
  const doc = await prisma.salidaDocumento.findUnique({
    where: { id: docId },
    include: { lineas: true },
  })
  if (!doc || doc.estado !== SALIDA_DOC_ESTADO.borrador) throw new Error('Documento no editable')

  const res = await resolvePaqueteParaSalida(rawCodigo)
  if (!res.ok) throw new Error(res.error)

  const p = res.paquete
  const aId = p.aserrioPaqueteId ? BigInt(p.aserrioPaqueteId) : null
  const rId = p.reaserrioPaqueteId ? BigInt(p.reaserrioPaqueteId) : null
  const mId = p.remanufacturaPaqueteId ? BigInt(p.remanufacturaPaqueteId) : null

  const dup = doc.lineas.some((ln) => {
    if (aId && ln.aserrioPaqueteId === aId) return true
    if (rId && ln.reaserrioPaqueteId === rId) return true
    if (mId && ln.remanufacturaPaqueteId === mId) return true
    return false
  })
  if (dup) throw new Error('Este paquete ya está en el documento')

  const ocupado = await paqueteOcupadoEnOtroBorrador(docId, aId, rId, mId)
  if (ocupado) throw new Error(ocupado)

  await prisma.salidaDocumentoLinea.create({
    data: {
      documentoId: docId,
      origenPaquete: p.origen,
      aserrioPaqueteId: aId,
      reaserrioPaqueteId: rId,
      remanufacturaPaqueteId: mId,
    },
  })
  revalidateVentas()
}

export async function removeLineaSalidaDraft(lineaId: string) {
  await requireCanEditUser()
  const id = parseId(lineaId, 'Línea')
  const ln = await prisma.salidaDocumentoLinea.findUnique({
    where: { id },
    include: { documento: true },
  })
  if (!ln || ln.documento.estado !== SALIDA_DOC_ESTADO.borrador) throw new Error('No se puede eliminar la línea')

  await prisma.salidaDocumentoLinea.delete({ where: { id } })
  revalidateVentas()
}

export async function confirmarSalidaDocumento(documentoId: string) {
  const { userId } = await requireCanEditUser()
  const docId = parseId(documentoId, 'Documento')

  await prisma.$transaction(async (tx) => {
    // Lectura dentro de la transacción para evitar doble confirmación concurrente.
    const doc = await tx.salidaDocumento.findUnique({
      where: { id: docId },
      include: { lineas: true },
    })
    if (!doc || doc.estado !== SALIDA_DOC_ESTADO.borrador) throw new Error('Solo se pueden confirmar borradores')
    const cliente = doc.cliente.trim()
    if (!cliente) throw new Error('Complete el cliente antes de confirmar')
    if (doc.lineas.length === 0) throw new Error('Agregue al menos un paquete')

    for (const ln of doc.lineas) {
      if (ln.aserrioPaqueteId) {
        const pak = await tx.aserrioPaquete.findUnique({ where: { id: ln.aserrioPaqueteId } })
        if (!pak) throw new Error('Paquete de aserradero no encontrado')
        const e = (pak.estado ?? '').toLowerCase()
        if (e === PAQUETE_ESTADO_SALIDA || e === 'vendido' || e === 'inactivo') {
          throw new Error(`Paquete ${pak.codigoQr} ya no está disponible`)
        }
        await tx.aserrioPaquete.update({
          where: { id: ln.aserrioPaqueteId },
          data: { estado: PAQUETE_ESTADO_SALIDA },
        })
        await tx.inventario.deleteMany({ where: { paqueteId: ln.aserrioPaqueteId } })
      } else if (ln.reaserrioPaqueteId) {
        const pak = await tx.reaserrioPaquete.findUnique({ where: { id: ln.reaserrioPaqueteId } })
        if (!pak) throw new Error('Paquete de re-aserrío no encontrado')
        const e = (pak.estado ?? '').toLowerCase()
        if (e === PAQUETE_ESTADO_SALIDA || e === 'vendido' || e === 'inactivo') {
          throw new Error(`Paquete ${pak.codigoQr} ya no está disponible`)
        }
        await tx.reaserrioPaquete.update({
          where: { id: ln.reaserrioPaqueteId },
          data: { estado: PAQUETE_ESTADO_SALIDA },
        })
      } else if (ln.remanufacturaPaqueteId) {
        const pak = await tx.remanufacturaPaquete.findUnique({ where: { id: ln.remanufacturaPaqueteId } })
        if (!pak) throw new Error('Paquete de remanufactura no encontrado')
        const e = (pak.estado ?? '').toLowerCase()
        if (e === PAQUETE_ESTADO_SALIDA || e === 'vendido' || e === 'inactivo') {
          throw new Error(`Paquete ${pak.codigoQr} ya no está disponible`)
        }
        await tx.remanufacturaPaquete.update({
          where: { id: ln.remanufacturaPaqueteId },
          data: { estado: PAQUETE_ESTADO_SALIDA },
        })
      }
    }

    await tx.salidaDocumento.update({
      where: { id: docId },
      data: {
        estado: SALIDA_DOC_ESTADO.confirmada,
        usuarioId: userId,
      },
    })
  })

  revalidateVentas()
}

export async function anularSalidaDocumento(documentoId: string) {
  await requireAdmin()
  const docId = parseId(documentoId, 'Documento')

  await prisma.$transaction(async (tx) => {
    const doc = await tx.salidaDocumento.findUnique({
      where: { id: docId },
      include: { lineas: true },
    })
    if (!doc || doc.estado !== SALIDA_DOC_ESTADO.confirmada) throw new Error('Solo se pueden anular salidas confirmadas')

    for (const ln of doc.lineas) {
      if (ln.aserrioPaqueteId) {
        const pid = ln.aserrioPaqueteId
        const [enRe, enRem] = await Promise.all([
          tx.reaserrioEntrada.findFirst({ where: { aserrioPaqueteId: pid }, select: { id: true } }),
          tx.remanufacturaEntrada.findFirst({ where: { aserrioPaqueteId: pid }, select: { id: true } }),
        ])
        const estadoRestaurado = enRe || enRem ? 'inactivo' : 'activo'
        await tx.aserrioPaquete.update({
          where: { id: pid },
          data: { estado: estadoRestaurado },
        })
      } else if (ln.reaserrioPaqueteId) {
        await tx.reaserrioPaquete.update({
          where: { id: ln.reaserrioPaqueteId },
          data: { estado: 'activo' },
        })
      } else if (ln.remanufacturaPaqueteId) {
        await tx.remanufacturaPaquete.update({
          where: { id: ln.remanufacturaPaqueteId },
          data: { estado: 'activo' },
        })
      }
    }
    await tx.salidaDocumento.update({
      where: { id: docId },
      data: { estado: SALIDA_DOC_ESTADO.anulada },
    })
  })

  revalidateVentas()
}

export async function deleteSalidaDraft(documentoId: string) {
  await requireCanEditUser()
  const docId = parseId(documentoId, 'Documento')
  const doc = await prisma.salidaDocumento.findUnique({ where: { id: docId } })
  if (!doc || doc.estado !== SALIDA_DOC_ESTADO.borrador) {
    throw new Error('Solo se pueden eliminar documentos en estado borrador.')
  }
  await withActionErrors('delete', () => prisma.salidaDocumento.delete({ where: { id: docId } }))
  revalidateVentas()
}
