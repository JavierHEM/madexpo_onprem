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
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import type { RemanufacturaSectorId } from '@/lib/remanufactura-sectors'

function rev() {
  const paths = [
    '/dashboard/remanufacturas',
    '/dashboard/remanufacturas/consumo',
    '/dashboard/remanufacturas/produccion',
    '/dashboard/remanufacturas/sector-1/consumo',
    '/dashboard/remanufacturas/sector-1/produccion',
    '/dashboard/remanufacturas/sector-2/consumo',
    '/dashboard/remanufacturas/sector-2/produccion',
  ]
  for (const p of paths) revalidatePath(p)
}

async function nextCorrelativo(sector: number): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `RM-S${sector}-${year}-`
  const last = await prisma.remanufactura.findFirst({
    where: { correlativo: { startsWith: prefix } },
    orderBy: { correlativo: 'desc' },
    select: { correlativo: true },
  })
  let n = 1
  if (last?.correlativo) {
    const m = last.correlativo.match(/-(\d+)$/)
    if (m) n = parseInt(m[1]!, 10) + 1
  }
  return `${prefix}${String(n).padStart(6, '0')}`
}

function tipoSalidaFromProduct(subNombre: string | null | undefined): string {
  const s = (subNombre || '').toLowerCase()
  if (s.includes('lateral')) return 'Laterales'
  if (s.includes('basa')) return 'Basas'
  return 'Producto Terminado Verde'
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

export async function lookupPaqueteRemanufactura(raw: string): Promise<LookupPaqueteOk | LookupPaqueteErr> {
  await requireCanEdit()
  const codigo = raw.trim()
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

  const ya = await prisma.remanufacturaEntrada.findFirst({ where: { aserrioPaqueteId: pak.id } })
  if (ya) return { ok: false, error: 'Este paquete ya fue ingresado en remanufacturas' }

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

/** Registro de consumo por producto (madera seca bruta / según sector). */
export async function saveRemanufacturaConsumo(data: {
  id?: string
  sector: RemanufacturaSectorId
  fecha: string
  turno: string
  maquinaId: string
  productoId: string
  cantidadPiezas: number
  numeroPaquetes?: number | null
  observaciones?: string
}) {
  const { userId } = await requireCanEdit()
  const fecha = new Date(data.fecha + 'T12:00:00')
  const maquinaId = BigInt(data.maquinaId)
  const cantidad = data.cantidadPiezas
  if (cantidad <= 0) throw new Error('Cantidad inválida')

  const producto = await prisma.producto.findUnique({
    where: { id: BigInt(data.productoId) },
    include: { subcategoria: true },
  })
  if (!producto) throw new Error('Producto no encontrado')

  const tipoSalida = 'Consumo'
  const m3unit = parseFloat(producto.mts3.toString())
  const m3 = cantidad * m3unit
  const np = data.numeroPaquetes != null && data.numeroPaquetes > 0 ? data.numeroPaquetes : null

  if (data.id) {
    const rid = BigInt(data.id)
    await prisma.remanufactura.update({
      where: { id: rid },
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        sector: data.sector,
        turno: data.turno.trim() || null,
        observaciones: data.observaciones?.trim() || null,
        total: cantidad,
        mts3: String(m3),
        movimiento: 'consumo',
      },
    })
    const existing = await prisma.remanufacturaDetalle.findFirst({ where: { remanufacturaId: rid } })
    if (existing) {
      await prisma.remanufacturaDetalle.update({
        where: { id: existing.id },
        data: {
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
          numeroPaquetes: np,
        },
      })
    } else {
      await prisma.remanufacturaDetalle.create({
        data: {
          remanufacturaId: rid,
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
          numeroPaquetes: np,
        },
      })
    }
  } else {
    const correlativo = await nextCorrelativo(data.sector)
    const head = await prisma.remanufactura.create({
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        observaciones: data.observaciones?.trim() || null,
        total: cantidad,
        mts3: String(m3),
        sector: data.sector,
        turno: data.turno.trim() || null,
        correlativo,
        movimiento: 'consumo',
      },
    })
    await prisma.remanufacturaDetalle.create({
      data: {
        remanufacturaId: head.id,
        tipoSalida,
        productoId: producto.id,
        cantidad,
        mts3: String(m3),
        numeroPaquetes: np,
      },
    })
  }
  rev()
}

/** Legado: ingreso por QR de paquetes aserradero (sin detalle de producto manual). */
export async function saveRemanufacturaConsumoPaquetesQr(data: {
  id?: string
  fecha: string
  maquinaId: string
  observaciones?: string
  paqueteIds: string[]
  sector?: RemanufacturaSectorId
}) {
  const { userId } = await requireCanEdit()
  const fecha = new Date(data.fecha + 'T12:00:00')
  const maquinaId = BigInt(data.maquinaId)
  const sector = data.sector ?? 1
  const ids = Array.from(new Set(data.paqueteIds.map((x) => x.trim()).filter(Boolean)))
  if (ids.length === 0) throw new Error('Agregue al menos un paquete')

  const paquetes = await prisma.aserrioPaquete.findMany({
    where: { id: { in: ids.map((i) => BigInt(i)) } },
    include: { aserrioDetalle: { include: { producto: true } } },
  })
  if (paquetes.length !== ids.length) throw new Error('Algún paquete no existe')

  for (const p of paquetes) {
    if (p.estado === 'inactivo') throw new Error(`Paquete ${p.codigoQr} está inactivo`)
    const ya = await prisma.remanufacturaEntrada.findFirst({ where: { aserrioPaqueteId: p.id } })
    if (ya && (!data.id || ya.remanufacturaId.toString() !== data.id)) {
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
      const previousEntries = await tx.remanufacturaEntrada.findMany({
        where: { remanufacturaId: rid },
        select: { aserrioPaqueteId: true },
      })
      const previousIds = previousEntries.map((e) => e.aserrioPaqueteId)

      await tx.remanufactura.update({
        where: { id: rid },
        data: {
          fecha,
          maquinaId,
          usuarioId: userId,
          observaciones: data.observaciones?.trim() || null,
          total,
          mts3: String(sumM3),
          movimiento: 'consumo',
          sector,
        },
      })
      await tx.remanufacturaEntrada.deleteMany({ where: { remanufacturaId: rid } })
      for (const ln of lineas) {
        await tx.remanufacturaEntrada.create({
          data: {
            remanufacturaId: rid,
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
      const correlativo = await nextCorrelativo(sector)
      const head = await tx.remanufactura.create({
        data: {
          fecha,
          maquinaId,
          usuarioId: userId,
          observaciones: data.observaciones?.trim() || null,
          total,
          mts3: String(sumM3),
          movimiento: 'consumo',
          sector,
          correlativo,
        },
      })
      for (const ln of lineas) {
        await tx.remanufacturaEntrada.create({
          data: {
            remanufacturaId: head.id,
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

export async function deleteRemanufactura(id: string) {
  await requireCanEdit()
  await withActionErrors('delete', async () => {
    const rid = BigInt(id)
    const entradas = await prisma.remanufacturaEntrada.findMany({
      where: { remanufacturaId: rid },
      select: { aserrioPaqueteId: true },
    })
    const paqueteIds = entradas.map((e) => e.aserrioPaqueteId)
    await prisma.$transaction(async (tx) => {
      await tx.remanufactura.delete({ where: { id: rid } })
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

export async function saveRemanufacturaProduccion(data: {
  id?: string
  sector: RemanufacturaSectorId
  fecha: string
  turno: string
  maquinaId: string
  productoId: string
  cantidad: number
  numeroPaquetes?: number | null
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

  const np = data.numeroPaquetes != null && data.numeroPaquetes > 0 ? data.numeroPaquetes : null

  if (data.id) {
    const remanufacturaId = BigInt(data.id)
    await prisma.remanufactura.update({
      where: { id: remanufacturaId },
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        total: cantidad,
        mts3: String(m3),
        sector: data.sector,
        turno: data.turno.trim() || null,
        movimiento: 'produccion',
      },
    })
    const existing = await prisma.remanufacturaDetalle.findFirst({ where: { remanufacturaId } })
    if (existing) {
      await prisma.remanufacturaDetalle.update({
        where: { id: existing.id },
        data: {
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
          numeroPaquetes: np,
        },
      })
    } else {
      await prisma.remanufacturaDetalle.create({
        data: {
          remanufacturaId,
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
          numeroPaquetes: np,
        },
      })
    }
  } else {
    const correlativo = await nextCorrelativo(data.sector)
    const head = await prisma.remanufactura.create({
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        total: cantidad,
        mts3: String(m3),
        sector: data.sector,
        turno: data.turno.trim() || null,
        correlativo,
        movimiento: 'produccion',
      },
    })
    const det = await prisma.remanufacturaDetalle.create({
      data: {
        remanufacturaId: head.id,
        tipoSalida,
        productoId: producto.id,
        cantidad,
        mts3: String(m3),
        numeroPaquetes: np,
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
      const rmPrefix = `RM-${prefixBase}`
      const existentes = await prisma.remanufacturaPaquete.findMany({
        where: { codigoQr: { startsWith: rmPrefix } },
        select: { codigoQr: true },
      })
      let nextCorrelativoNum = inicioCorrelativo
      if (existentes.length) {
        const nums = existentes
          .map((r) => {
            const m = r.codigoQr.match(/-(\d{5})$/)
            return m ? parseInt(m[1]!, 10) : 0
          })
          .filter((n) => n > 0)
        if (nums.length) {
          nextCorrelativoNum = Math.max(Math.max(...nums) + 1, inicioCorrelativo)
        }
      }
      const codigoQr = `RM-${generatePackageCodeMaquinaCentroCosto(codigoMaquina, codigoCC, nextCorrelativoNum)}`
      const fechaPaquete = data.fecha
      const horaPaquete = new Date().toTimeString().slice(0, 5)
      const partes: string[] = [`COD ${codigoQr}`]
      if (nombreMaquina) partes.push(`MQ ${nombreMaquina}`)
      if (codigoCC) partes.push(`CC ${codigoCC}`)
      if (nombreCategoria) partes.push(`CAT ${nombreCategoria}`)
      partes.push(`PROD ${producto.nombre}`)
      const etiqueta = partes.join(' | ').slice(0, 100)

      await inactivarPaquetesActivosDelMismoRegistroProduccion('remanufactura', head.id)
      await prisma.remanufacturaPaquete.create({
        data: {
          remanufacturaId: head.id,
          remanufacturaDetalleId: det.id,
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

/** Inhabilita el QR de un paquete RM- (no pisa salida / vendido / anulado). */
export async function disableRemanufacturaPaquete(paqueteId: string) {
  await requireCanEdit()
  await inactivarUnPaqueteSiPermitido('remanufactura', BigInt(paqueteId))
  rev()
}
