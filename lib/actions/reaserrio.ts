'use server'

import { withActionErrors } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { generatePackageCodeMaquinaCentroCosto } from '@/lib/qr-generator'
import {
  inactivarPaquetesActivosDelMismoRegistroProduccion,
  inactivarUnPaqueteSiPermitido,
} from '@/lib/server/inactivar-paquete-qr-anterior'

function rev() {
  revalidatePath('/dashboard/reaserrio/consumo')
  revalidatePath('/dashboard/reaserrio/produccion')
}

function tipoSalidaFromProduct(subNombre: string | null | undefined): string {
  const s = (subNombre || '').toLowerCase()
  if (s.includes('lateral')) return 'Laterales'
  if (s.includes('basa')) return 'Basas'
  return 'Producto Terminado Verde'
}

function m3DesdePaquete(
  pak: {
    cantidadPiezas: number
    espesor: unknown
    largo: unknown
    ancho: unknown
    aserrioDetalle: {
      producto: { mts3: unknown } | null
    } | null
  } | null
): number {
  if (!pak) return 0
  const n = pak.cantidadPiezas
  const prod = pak.aserrioDetalle?.producto
  if (prod) {
    return n * parseFloat(String(prod.mts3))
  }
  if (pak.espesor != null && pak.largo != null && pak.ancho != null) {
    const e = Number(pak.espesor)
    const l = Number(pak.largo)
    const a = Number(pak.ancho)
    if (e > 0 && l > 0 && a > 0) {
      const volPieza = (e / 1000) * (l / 1000) * (a / 1000)
      return volPieza * n
    }
  }
  return 0
}

export type LookupPaqueteOk = {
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

export type LookupPaqueteErr = { ok: false; error: string }

export async function lookupPaqueteAserrioByCodigo(raw: string): Promise<LookupPaqueteOk | LookupPaqueteErr> {
  await requireCanEdit()
  const codigo = raw.trim()
  if (!codigo) return { ok: false, error: 'Ingrese un código' }

  const include = { aserrioDetalle: { include: { producto: true } } } as const

  let pak = await prisma.aserrioPaquete.findFirst({
    where: {
      OR: [{ codigoQr: codigo }, { etiqueta: codigo }],
    },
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

  /** El bloqueo real es esta fila, no solo `aserrio_paquetes.estado` (pueden desalinearse). */
  const ya = await prisma.reaserrioEntrada.findFirst({
    where: { aserrioPaqueteId: pak.id },
    select: { reaserrioId: true },
  })
  if (ya) {
    const e = (pak.estado ?? '').toLowerCase()
    const pareceDisponible = !e || e === 'activo'
    if (pareceDisponible) {
      await prisma.aserrioPaquete.update({
        where: { id: pak.id },
        data: { estado: 'inactivo' },
      })
    }
    return {
      ok: false,
      error: `Este paquete ya está en un consumo de re-aserrío (registro n.º ${ya.reaserrioId}). La app usa la tabla reaserrio_entrada como vínculo; el estado del paquete debería ser «inactivo». Revise Re-aserrío → Consumo: debe quitar el paquete de ese registro o eliminar el consumo si el paquete debe volver a ingresarse.`,
    }
  }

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

export async function saveReaserrioConsumo(data: {
  id?: string
  fecha: string
  maquinaId: string
  observaciones?: string
  paqueteIds: string[]
}) {
  const { userId } = await requireCanEdit()
  const fecha = new Date(data.fecha + 'T12:00:00')
  const maquinaId = BigInt(data.maquinaId)
  const ids = Array.from(new Set(data.paqueteIds.map((x) => x.trim()).filter(Boolean)))
  if (ids.length === 0) throw new Error('Agregue al menos un paquete')

  const paquetes = await prisma.aserrioPaquete.findMany({
    where: { id: { in: ids.map((i) => BigInt(i)) } },
    include: { aserrioDetalle: { include: { producto: true } } },
  })
  if (paquetes.length !== ids.length) throw new Error('Algún paquete no existe')

  for (const p of paquetes) {
    if (p.estado === 'inactivo') throw new Error(`Paquete ${p.codigoQr} está inactivo`)
    const ya = await prisma.reaserrioEntrada.findFirst({
      where: { aserrioPaqueteId: p.id },
    })
    if (ya && (!data.id || ya.reaserrioId.toString() !== data.id)) {
      throw new Error(`El paquete ${p.codigoQr} ya fue ingresado en otro registro`)
    }
  }

  let total = 0
  let sumM3 = 0
  const lineas: { id: bigint; cantidad: number; mts3: number }[] = []
  for (const p of paquetes) {
    const cantidad = p.cantidadPiezas
    const m3 = m3DesdePaquete(p)
    total += cantidad
    sumM3 += m3
    lineas.push({ id: p.id, cantidad, mts3: m3 })
  }

  await prisma.$transaction(async (tx) => {
    if (data.id) {
      const rid = BigInt(data.id)
      const previousEntries = await tx.reaserrioEntrada.findMany({
        where: { reaserrioId: rid },
        select: { aserrioPaqueteId: true },
      })
      const previousIds = previousEntries.map((e) => e.aserrioPaqueteId)

      await tx.reaserrio.update({
        where: { id: rid },
        data: {
          fecha,
          maquinaId,
          usuarioId: userId,
          observaciones: data.observaciones?.trim() || null,
          total,
          mts3: String(sumM3),
        },
      })
      await tx.reaserrioEntrada.deleteMany({ where: { reaserrioId: rid } })
      for (const ln of lineas) {
        await tx.reaserrioEntrada.create({
          data: {
            reaserrioId: rid,
            aserrioPaqueteId: ln.id,
            cantidad: ln.cantidad,
            mts3: String(ln.mts3),
          },
        })
      }
      const newSet = new Set(lineas.map((l) => l.id.toString()))
      for (const prev of previousIds) {
        if (!newSet.has(prev.toString())) {
          await tx.aserrioPaquete.update({
            where: { id: prev },
            data: { estado: 'activo' },
          })
        }
      }
      for (const ln of lineas) {
        await tx.aserrioPaquete.update({
          where: { id: ln.id },
          data: { estado: 'inactivo' },
        })
      }
    } else {
      const head = await tx.reaserrio.create({
        data: {
          fecha,
          maquinaId,
          usuarioId: userId,
          observaciones: data.observaciones?.trim() || null,
          total,
          mts3: String(sumM3),
        },
      })
      for (const ln of lineas) {
        await tx.reaserrioEntrada.create({
          data: {
            reaserrioId: head.id,
            aserrioPaqueteId: ln.id,
            cantidad: ln.cantidad,
            mts3: String(ln.mts3),
          },
        })
      }
      for (const ln of lineas) {
        await tx.aserrioPaquete.update({
          where: { id: ln.id },
          data: { estado: 'inactivo' },
        })
      }
    }
  })
  rev()
}

export async function deleteReaserrio(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', async () => {
    const rid = BigInt(id)
    const entradas = await prisma.reaserrioEntrada.findMany({
      where: { reaserrioId: rid },
      select: { aserrioPaqueteId: true },
    })
    const paqueteIds = entradas.map((e) => e.aserrioPaqueteId)
    await prisma.$transaction(async (tx) => {
      await tx.reaserrio.delete({ where: { id: rid } })
      if (paqueteIds.length > 0) {
        await tx.aserrioPaquete.updateMany({
          where: { id: { in: paqueteIds } },
          data: { estado: 'activo' },
        })
      }
    })
  })
  rev()
}

export async function saveReaserrioProduccion(data: {
  id?: string
  fecha: string
  maquinaId: string
  productoId: string
  cantidad: number
}) {
  const { userId } = await requireCanEdit()
  const fecha = new Date(data.fecha + 'T12:00:00')
  const maquinaId = BigInt(data.maquinaId)
  const cantidad = data.cantidad
  if (cantidad <= 0) throw new Error('Cantidad inválida')

  const producto = await prisma.producto.findUnique({
    where: { id: BigInt(data.productoId) },
    include: { subcategoria: true, centroCosto: true, categoria: true },
  })
  if (!producto) throw new Error('Producto no encontrado')

  const tipoSalida = tipoSalidaFromProduct(producto.subcategoria?.nombre)
  const m3unit = parseFloat(producto.mts3.toString())
  const m3 = cantidad * m3unit

  const piezasPorPaquete = producto.piezasPorPaquete
  if (piezasPorPaquete != null && cantidad > piezasPorPaquete) {
    throw new Error('La cantidad no puede superar piezas por paquete')
  }

  if (data.id) {
    const reaserrioId = BigInt(data.id)
    await prisma.reaserrio.update({
      where: { id: reaserrioId },
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        total: cantidad,
        mts3: String(m3),
      },
    })
    const existing = await prisma.reaserrioDetalle.findFirst({ where: { reaserrioId } })
    if (existing) {
      await prisma.reaserrioDetalle.update({
        where: { id: existing.id },
        data: {
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
        },
      })
    } else {
      await prisma.reaserrioDetalle.create({
        data: {
          reaserrioId,
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
        },
      })
    }
  } else {
    const head = await prisma.reaserrio.create({
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        total: cantidad,
        mts3: String(m3),
      },
    })
    const det = await prisma.reaserrioDetalle.create({
      data: {
        reaserrioId: head.id,
        tipoSalida,
        productoId: producto.id,
        cantidad,
        mts3: String(m3),
      },
    })

    const ppp = piezasPorPaquete
    if (ppp != null && ppp > 0 && cantidad > 0 && cantidad <= ppp) {
      const maquina = await prisma.maquina.findUnique({ where: { id: maquinaId } })
      const codigoMaquina = maquina?.codigo?.trim() || '00'
      const nombreMaquina = maquina?.nombre || ''
      const cc = producto.centroCosto
      const codigoCC = cc?.codigo?.trim() || '01'
      const inicioCorrelativo = cc?.correlativoInicio && cc.correlativoInicio > 0 ? cc.correlativoInicio : 1
      const nombreCategoria = producto.categoria?.nombre || ''

      const prefixBase = generatePackageCodeMaquinaCentroCosto(codigoMaquina, codigoCC, 0).slice(0, -5)
      const rePrefix = `RE-${prefixBase}`
      const existentes = await prisma.reaserrioPaquete.findMany({
        where: { codigoQr: { startsWith: rePrefix } },
        select: { codigoQr: true },
      })
      let nextCorrelativo = inicioCorrelativo
      if (existentes.length) {
        const nums = existentes
          .map((r) => {
            const m = r.codigoQr.match(/-(\d{5})$/)
            return m ? parseInt(m[1]!, 10) : 0
          })
          .filter((n) => n > 0)
        if (nums.length) {
          nextCorrelativo = Math.max(Math.max(...nums) + 1, inicioCorrelativo)
        }
      }
      const codigoQr = `RE-${generatePackageCodeMaquinaCentroCosto(codigoMaquina, codigoCC, nextCorrelativo)}`
      const fechaPaquete = data.fecha
      const horaPaquete = new Date().toTimeString().slice(0, 5)
      const partes: string[] = [`COD ${codigoQr}`]
      if (nombreMaquina) partes.push(`MQ ${nombreMaquina}`)
      if (codigoCC) partes.push(`CC ${codigoCC}`)
      if (nombreCategoria) partes.push(`CAT ${nombreCategoria}`)
      partes.push(`PROD ${producto.nombre}`)
      const etiqueta = partes.join(' | ').slice(0, 100)

      await inactivarPaquetesActivosDelMismoRegistroProduccion('reaserrio', head.id)
      await prisma.reaserrioPaquete.create({
        data: {
          reaserrioId: head.id,
          reaserrioDetalleId: det.id,
          tipoSalida,
          cantidadPiezas: cantidad,
          etiqueta,
          codigoQr,
          fecha: new Date(fechaPaquete + 'T12:00:00'),
          hora: new Date(`1970-01-01T${horaPaquete}:00`),
        },
      })
    }
  }
  rev()
}

/** Inhabilita el QR de un paquete RE- (misma regla que aserradero: no pisa salida / vendido / anulado). */
export async function disableReaserrioPaquete(paqueteId: string) {
  await requireCanEdit()
  await inactivarUnPaqueteSiPermitido('reaserrio', BigInt(paqueteId))
  rev()
}
