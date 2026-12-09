'use server'

import { z } from 'zod'
import { getActionErrorMessage } from '@/lib/action-errors'
import { prisma } from '@/lib/prisma'
import { requireReportes } from '@/lib/server/auth-guard'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import { labelTurnoAserraderoProduccion } from '@/lib/format'
import type { MovimientoMaquinaRow, ProcesoConsumo } from '@/lib/consumo-maquina-report'

const MAX_DIAS = 400

const rangoSchema = z
  .object({
    fechaDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inicial inválida'),
    fechaHasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha final inválida'),
  })
  .refine((v) => v.fechaDesde <= v.fechaHasta, 'La fecha inicial no puede ser posterior a la final')

export type ConsumoMaquinaDataResult = { data: MovimientoMaquinaRow[] } | { error: string }

/** YYYY-MM-DD de una columna DATE (Prisma la entrega como medianoche UTC). */
function ymd(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function turno(v: string | null | undefined): string | null {
  const t = labelTurnoAserraderoProduccion(v)
  return t === '—' ? null : t
}

type ProductoSel = {
  nombre: string
  medida: string
  codSoftland: string | null
  centroCosto: { codigo: string; nombre: string } | null
} | null

const productoSelect = {
  select: {
    nombre: true,
    medida: true,
    codSoftland: true,
    centroCosto: { select: { codigo: true, nombre: true } },
  },
} as const

function datosProducto(p: ProductoSel) {
  return {
    producto: p?.nombre ?? 'Producto sin ficha',
    codigoSoftland: p?.codSoftland ?? null,
    medida: p?.medida ?? null,
    centroCostoCodigo: p?.centroCosto?.codigo ?? null,
    centroCostoNombre: p?.centroCosto?.nombre ?? null,
  }
}

const sinCentro = { centroCostoCodigo: null, centroCostoNombre: null }

function medidaTrozo(medida: string | null | undefined): string | null {
  const s = String(medida ?? '').trim()
  if (!s) return null
  return s.includes('"') ? s : `${s}"`
}

type Maq = { id: bigint; nombre: string; codigo: string | null } | null

function datosMaquina(m: Maq) {
  return {
    maquinaId: m ? String(m.id) : null,
    maquina: m?.nombre ?? 'Sin máquina',
    maquinaCodigo: m?.codigo ?? null,
  }
}

const paqueteAserradero = {
  select: {
    codigoQr: true,
    cantidadPiezas: true,
    espesor: true,
    largo: true,
    ancho: true,
    aserrioDetalle: {
      select: {
        producto: {
          select: {
            nombre: true,
            medida: true,
            mts3: true,
            codSoftland: true,
            centroCosto: { select: { codigo: true, nombre: true } },
          },
        },
      },
    },
  },
} as const

/**
 * Movimientos (consumo y producción) de todas las máquinas en el rango de fechas, inclusive.
 * El filtrado por proceso, máquina y centro de costo se hace en el cliente (buildConsumoMaquinaReport).
 */
export async function getConsumoMaquinaData(input: {
  fechaDesde: string
  fechaHasta: string
}): Promise<ConsumoMaquinaDataResult> {
  try {
    await requireReportes()
    const parsed = rangoSchema.safeParse(input)
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Rango inválido' }
    const { fechaDesde, fechaHasta } = parsed.data
    const gte = new Date(`${fechaDesde}T00:00:00Z`)
    const lte = new Date(`${fechaHasta}T23:59:59.999Z`)
    if ((lte.getTime() - gte.getTime()) / 86_400_000 > MAX_DIAS) {
      return { error: `El rango máximo es de ${MAX_DIAS} días` }
    }
    const fecha = { gte, lte }
    const maquina = { select: { id: true, nombre: true, codigo: true } } as const

    const [descortezados, aserrios, reaserrios, remanufacturas] = await Promise.all([
      prisma.descortezado.findMany({
        where: { fecha },
        select: {
          id: true,
          fecha: true,
          maquina,
          detalles: {
            select: {
              cantidad: true,
              cantidadRechazo: true,
              mts3: true,
              mts3Rechazo: true,
              diametro: true,
              trozo: { select: { nombre: true, medida: true, codSoftland: true } },
            },
          },
        },
      }),
      prisma.aserrio.findMany({
        where: { fecha },
        select: {
          id: true,
          fecha: true,
          turno: true,
          tipoRegistro: true,
          codigoCorrelativo: true,
          maquina,
          entradas: {
            select: {
              cantidad: true,
              mts3: true,
              trozo: { select: { nombre: true, medida: true, codSoftland: true } },
            },
          },
          detalles: {
            select: {
              cantidad: true,
              mts3: true,
              tipoSalida: true,
              esDimensionado: true,
              espesorCustom: true,
              anchoCustom: true,
              largoCustom: true,
              producto: productoSelect,
              paquete: { select: { codigoQr: true } },
            },
          },
        },
      }),
      prisma.reaserrio.findMany({
        where: { fecha },
        select: {
          id: true,
          fecha: true,
          maquina,
          entradas: { select: { cantidad: true, mts3: true, aserrioPaquete: paqueteAserradero } },
          detalles: {
            select: { cantidad: true, mts3: true, producto: productoSelect, _count: { select: { paquetes: true } } },
          },
        },
      }),
      prisma.remanufactura.findMany({
        where: { fecha },
        select: {
          id: true,
          fecha: true,
          turno: true,
          sector: true,
          movimiento: true,
          correlativo: true,
          maquina,
          entradas: { select: { cantidad: true, mts3: true, aserrioPaquete: paqueteAserradero } },
          detalles: {
            select: { cantidad: true, mts3: true, producto: productoSelect, _count: { select: { paquetes: true } } },
          },
        },
      }),
    ])

    const rows: MovimientoMaquinaRow[] = []

    // Descortezado: consume todos los trozos que entran (útiles + rechazo); produce el trozo útil.
    for (const d of descortezados) {
      for (const det of d.detalles) {
        const base = {
          fecha: ymd(d.fecha),
          turno: null,
          proceso: 'Descortezado' as ProcesoConsumo,
          ...datosMaquina(d.maquina),
          codigoSoftland: det.trozo?.codSoftland ?? null,
          medida: medidaTrozo(det.trozo?.medida ?? String(det.diametro)),
          ...sinCentro,
          referencia: `Descortezado N° ${d.id}`,
        }
        const piezasTotal = det.cantidad + det.cantidadRechazo
        const m3Total = num(det.mts3) + num(det.mts3Rechazo)
        if (piezasTotal > 0 || m3Total > 0) {
          rows.push({
            ...base,
            tipo: 'Consumo',
            origen: 'Trozo',
            producto: det.trozo?.nombre ?? `Trozo ${det.diametro}"`,
            piezas: piezasTotal,
            m3: m3Total,
          })
        }
        if (det.cantidad > 0 || num(det.mts3) > 0) {
          rows.push({
            ...base,
            tipo: 'Producción',
            origen: 'Trozo descortezado',
            producto: `${det.trozo?.nombre ?? `Trozo ${det.diametro}"`} descortezado`,
            piezas: det.cantidad,
            m3: num(det.mts3),
          })
        }
      }
    }

    // Aserradero: consumo = trozos (tipo_registro consumo); producción = detalle de salida.
    for (const a of aserrios) {
      const base = {
        fecha: ymd(a.fecha),
        turno: turno(a.turno),
        proceso: 'Aserradero' as ProcesoConsumo,
        ...datosMaquina(a.maquina),
      }
      if (a.tipoRegistro === 'consumo') {
        for (const e of a.entradas) {
          rows.push({
            ...base,
            tipo: 'Consumo',
            origen: 'Trozo',
            producto: e.trozo?.nombre ?? 'Trozo',
            codigoSoftland: e.trozo?.codSoftland ?? null,
            medida: medidaTrozo(e.trozo?.medida),
            ...sinCentro,
            piezas: e.cantidad,
            m3: num(e.mts3),
            referencia: a.codigoCorrelativo ?? `Aserradero N° ${a.id}`,
          })
        }
      } else {
        for (const det of a.detalles) {
          const p = datosProducto(det.producto)
          const dims =
            !det.producto && det.esDimensionado
              ? [det.espesorCustom, det.anchoCustom, det.largoCustom].map((x) => (x == null ? '?' : num(x))).join('×')
              : null
          rows.push({
            ...base,
            tipo: 'Producción',
            origen: det.tipoSalida || 'Producto',
            ...p,
            producto: det.producto ? p.producto : dims ? `Dimensionado ${dims} mm` : p.producto,
            piezas: det.cantidad,
            m3: num(det.mts3),
            referencia: det.paquete?.codigoQr ?? a.codigoCorrelativo ?? `Aserradero N° ${a.id}`,
            paquetes: det.paquete ? 1 : 0,
          })
        }
      }
    }

    // Re-aserrío: consumo = paquetes de aserradero ingresados; producción = detalle de productos.
    for (const r of reaserrios) {
      const base = {
        fecha: ymd(r.fecha),
        turno: null,
        proceso: 'Re-aserrío' as ProcesoConsumo,
        ...datosMaquina(r.maquina),
      }
      for (const e of r.entradas) {
        const pak = e.aserrioPaquete
        rows.push({
          ...base,
          tipo: 'Consumo',
          origen: 'Paquete aserradero',
          ...datosProducto(pak.aserrioDetalle?.producto ?? null),
          piezas: e.cantidad,
          m3: num(e.mts3) || m3DesdePaquete(pak),
          referencia: pak.codigoQr,
        })
      }
      for (const det of r.detalles) {
        rows.push({
          ...base,
          tipo: 'Producción',
          origen: 'Producto',
          ...datosProducto(det.producto),
          piezas: det.cantidad,
          m3: num(det.mts3),
          referencia: `Re-aserrío N° ${r.id}`,
          paquetes: det._count.paquetes,
        })
      }
    }

    // Remanufacturas: movimiento consumo/producción; el consumo puede venir por producto o por paquete QR.
    for (const r of remanufacturas) {
      const tipo = r.movimiento === 'consumo' ? 'Consumo' : 'Producción'
      const base = {
        tipo: tipo as MovimientoMaquinaRow['tipo'],
        fecha: ymd(r.fecha),
        turno: turno(r.turno),
        proceso: (r.sector === 2 ? 'Remanufactura S2' : 'Remanufactura S1') as ProcesoConsumo,
        ...datosMaquina(r.maquina),
        referencia: r.correlativo ?? `Remanufactura N° ${r.id}`,
      }
      for (const det of r.detalles) {
        rows.push({
          ...base,
          origen: 'Producto',
          ...datosProducto(det.producto),
          piezas: det.cantidad,
          m3: num(det.mts3),
          paquetes: tipo === 'Producción' ? det._count.paquetes : undefined,
        })
      }
      for (const e of r.entradas) {
        const pak = e.aserrioPaquete
        rows.push({
          ...base,
          origen: 'Paquete aserradero',
          ...datosProducto(pak.aserrioDetalle?.producto ?? null),
          piezas: e.cantidad,
          m3: num(e.mts3) || m3DesdePaquete(pak),
          referencia: pak.codigoQr,
        })
      }
    }

    return { data: rows }
  } catch (error) {
    return { error: getActionErrorMessage(error, { fallback: 'No se pudo cargar el reporte de consumo' }) }
  }
}
