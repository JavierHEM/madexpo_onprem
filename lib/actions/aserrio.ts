'use server'

import { withActionErrors } from '@/lib/action-errors'
import { parseAserrioProduccionMotivo } from '@/lib/aserrio-produccion-motivos'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { generatePackageCodeMaquinaCentroCosto } from '@/lib/qr-generator'
import {
  inactivarPaquetesActivosDelMismoRegistroProduccion,
  inactivarUnPaqueteSiPermitido,
} from '@/lib/server/inactivar-paquete-qr-anterior'
import { recalcStockCanchaForDates, revalidateStockCanchaPath } from '@/lib/server/stock-cancha'

function rev() {
  revalidatePath('/dashboard/aserrio')
  revalidatePath('/dashboard/aserrio/consumo')
  revalidatePath('/dashboard/aserrio/produccion')
}

function revConsumo() {
  rev()
  revalidateStockCanchaPath()
}

function tipoSalidaFromProduct(subNombre: string | null | undefined): string {
  const s = (subNombre || '').toLowerCase()
  if (s.includes('lateral')) return 'Laterales'
  if (s.includes('basa')) return 'Basas'
  return 'Producto Terminado Verde'
}

export async function saveAserrioConsumo(data: {
  id?: string
  fecha: string
  cantidades: { trozoId: string; cantidad: number }[]
}) {
  const { userId } = await requireCanEdit()
  const fecha = new Date(data.fecha + 'T12:00:00')
  const rows = data.cantidades.filter((c) => c.cantidad > 0)
  if (rows.length === 0) throw new Error('Ingrese al menos un trozo con cantidad > 0')

  const trozos = await prisma.trozo.findMany({
    where: { id: { in: rows.map((r) => BigInt(r.trozoId)) } },
  })
  const m3 = new Map(trozos.map((t) => [t.id.toString(), parseFloat(t.mts3.toString())]))
  let total = 0
  let sumM3 = 0
  for (const r of rows) {
    total += r.cantidad
    sumM3 += r.cantidad * (m3.get(r.trozoId) ?? 0)
  }

  if (data.id) {
    const id = BigInt(data.id)
    const prev = await prisma.aserrio.findUnique({ where: { id }, select: { fecha: true } })
    await prisma.aserrio.update({
      where: { id },
      data: {
        fecha,
        tipoRegistro: 'consumo',
        maquinaId: null,
        usuarioId: userId,
        total,
        mts3: String(sumM3),
      },
    })
    await prisma.aserrioEntrada.deleteMany({ where: { aserrioId: id } })
    for (const r of rows) {
      const mm = m3.get(r.trozoId) ?? 0
      await prisma.aserrioEntrada.create({
        data: {
          aserrioId: id,
          trozoId: BigInt(r.trozoId),
          cantidad: r.cantidad,
          mts3: String(r.cantidad * mm),
        },
      })
    }
    await recalcStockCanchaForDates([prev?.fecha, data.fecha])
  } else {
    const head = await prisma.aserrio.create({
      data: {
        fecha,
        tipoRegistro: 'consumo',
        maquinaId: null,
        usuarioId: userId,
        total,
        mts3: String(sumM3),
      },
    })
    for (const r of rows) {
      const mm = m3.get(r.trozoId) ?? 0
      await prisma.aserrioEntrada.create({
        data: {
          aserrioId: head.id,
          trozoId: BigInt(r.trozoId),
          cantidad: r.cantidad,
          mts3: String(r.cantidad * mm),
        },
      })
    }
    await recalcStockCanchaForDates([data.fecha])
  }
  revConsumo()
}

export async function saveAserrioProduccion(data: {
  id?: string
  fecha: string
  turno: 'dia' | 'tarde'
  maquinaId: string
  productoId: string
  cantidad: number
  motivo?: string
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
  const turnoLabel = data.turno === 'tarde' ? 'Noche' : 'Día'

  const piezasPorPaquete = producto.piezasPorPaquete
  const cantidadMenorPaquete =
    piezasPorPaquete != null && cantidad > 0 && cantidad < piezasPorPaquete
  const motivo = cantidadMenorPaquete ? parseAserrioProduccionMotivo(data.motivo) : null
  if (cantidadMenorPaquete && !motivo) {
    throw new Error(
      'Seleccione un motivo cuando la cantidad es menor que piezas por paquete: Pedido especial, No hay madera o Maquina detenida'
    )
  }
  if (piezasPorPaquete != null && cantidad > piezasPorPaquete) {
    throw new Error('La cantidad no puede superar piezas por paquete')
  }

  if (data.id) {
    const aserrioId = BigInt(data.id)
    await prisma.aserrio.update({
      where: { id: aserrioId },
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        tipoRegistro: 'produccion',
        turno: turnoLabel,
        total: cantidad,
        mts3: String(m3),
      },
    })
    const existing = await prisma.aserrioDetalle.findFirst({ where: { aserrioId } })
    if (existing) {
      await prisma.aserrioDetalle.update({
        where: { id: existing.id },
        data: {
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
          motivoProduccion: motivo,
        },
      })
    } else {
      await prisma.aserrioDetalle.create({
        data: {
          aserrioId,
          tipoSalida,
          productoId: producto.id,
          cantidad,
          mts3: String(m3),
          motivoProduccion: motivo,
        },
      })
    }
  } else {
    const head = await prisma.aserrio.create({
      data: {
        fecha,
        maquinaId,
        usuarioId: userId,
        tipoRegistro: 'produccion',
        turno: turnoLabel,
        total: cantidad,
        mts3: String(m3),
      },
    })
    const det = await prisma.aserrioDetalle.create({
      data: {
        aserrioId: head.id,
        tipoSalida,
        productoId: producto.id,
        cantidad,
        mts3: String(m3),
        motivoProduccion: motivo,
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

      const prefix = generatePackageCodeMaquinaCentroCosto(codigoMaquina, codigoCC, 0).slice(0, -5)
      const existentes = await prisma.aserrioPaquete.findMany({
        where: { codigoQr: { startsWith: prefix } },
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
      const codigoQr = generatePackageCodeMaquinaCentroCosto(codigoMaquina, codigoCC, nextCorrelativo)
      const fechaPaquete = data.fecha
      const horaPaquete = new Date().toTimeString().slice(0, 5)
      const partes: string[] = [`COD ${codigoQr}`]
      if (nombreMaquina) partes.push(`MQ ${nombreMaquina}`)
      if (codigoCC) partes.push(`CC ${codigoCC}`)
      if (nombreCategoria) partes.push(`CAT ${nombreCategoria}`)
      partes.push(`PROD ${producto.nombre}`)
      const etiqueta = partes.join(' | ').slice(0, 100)

      await inactivarPaquetesActivosDelMismoRegistroProduccion('aserrio', head.id)
      const paq = await prisma.aserrioPaquete.create({
        data: {
          aserrioId: head.id,
          aserrioDetalleId: det.id,
          tipoSalida,
          cantidadPiezas: cantidad,
          etiqueta,
          codigoQr,
          fecha: new Date(fechaPaquete + 'T12:00:00'),
          hora: new Date(`1970-01-01T${horaPaquete}:00`),
          estado: 'activo',
        },
      })
      await prisma.aserrioDetalle.update({
        where: { id: det.id },
        data: { paqueteId: paq.id },
      })
    }
  }
  rev()
}

export async function deleteAserrio(id: string) {
  await requireCanEdit()
  const bid = BigInt(id)
  const prev = await prisma.aserrio.findUnique({
    where: { id: bid },
    select: { fecha: true, tipoRegistro: true },
  })
  await withActionErrors('delete', () => prisma.aserrio.delete({ where: { id: bid } }))
  if (prev?.tipoRegistro === 'consumo') {
    await recalcStockCanchaForDates([prev.fecha])
    revalidateStockCanchaPath()
  }
  rev()
}

/** Deshabilita el QR del paquete (no borra historial). No altera paquetes ya en salida / vendido / anulado. */
export async function disableAserrioPaquete(paqueteId: string) {
  await requireCanEdit()
  await inactivarUnPaqueteSiPermitido('aserrio', BigInt(paqueteId))
  rev()
}
