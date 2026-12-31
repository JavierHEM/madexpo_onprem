import { prisma } from '@/lib/prisma'
import type { SalidaLineaExcel } from '@/lib/salidas-excel-types'
import { fechaHoraWhere } from '@/lib/server/salidas-list'

const productoSelect = {
  nombre: true,
  mts3: true,
  espesor: true,
  largo: true,
  ancho: true,
  centroCosto: { select: { codigo: true } },
} as const

type Prod = { nombre: string; mts3: unknown; centroCosto: { codigo: string } | null } | null

/**
 * Líneas (paquetes) de los documentos del listado, con producto, m³ y centro de costo.
 * Mismo filtro, orden y tope que `listSalidaDocumentos`. Una sola consulta con joins (sin N+1).
 * m³ = piezas × m³ unitario del producto; en aserradero, si no hay producto, se usan las dimensiones
 * del paquete (mismo criterio que `m3DesdePaquete` del stock).
 */
export async function listSalidaLineasExcel(
  desde?: string,
  hasta?: string,
  take = 500
): Promise<SalidaLineaExcel[]> {
  const docs = await prisma.salidaDocumento.findMany({
    where: fechaHoraWhere(desde, hasta),
    orderBy: { fechaHora: 'desc' },
    take,
    select: {
      numeroDocumento: true,
      fechaHora: true,
      cliente: true,
      tipoSalida: true,
      estado: true,
      lineas: {
        orderBy: { id: 'asc' },
        select: {
          aserrioPaquete: {
            select: {
              codigoQr: true,
              cantidadPiezas: true,
              espesor: true,
              largo: true,
              ancho: true,
              aserrioDetalle: { select: { producto: { select: productoSelect } } },
            },
          },
          reaserrioPaquete: {
            select: {
              codigoQr: true,
              cantidadPiezas: true,
              reaserrioDetalle: { select: { producto: { select: productoSelect } } },
            },
          },
          remanufacturaPaquete: {
            select: {
              codigoQr: true,
              cantidadPiezas: true,
              remanufacturaDetalle: { select: { producto: { select: productoSelect } } },
            },
          },
        },
      },
    },
  })

  const out: SalidaLineaExcel[] = []
  for (const d of docs) {
    for (const l of d.lineas) {
      let codigoQr = ''
      let piezas = 0
      let prod: Prod = null
      let m3 = 0
      if (l.aserrioPaquete) {
        const p = l.aserrioPaquete
        codigoQr = p.codigoQr
        piezas = p.cantidadPiezas
        prod = (p.aserrioDetalle?.producto ?? null) as Prod
        if (prod) m3 = piezas * (parseFloat(String(prod.mts3)) || 0)
        else if (p.espesor != null && p.largo != null && p.ancho != null) {
          const e = Number(p.espesor)
          const lg = Number(p.largo)
          const a = Number(p.ancho)
          if (e > 0 && lg > 0 && a > 0) m3 = (e / 1000) * (lg / 1000) * (a / 1000) * piezas
        }
      } else if (l.reaserrioPaquete) {
        const p = l.reaserrioPaquete
        codigoQr = p.codigoQr
        piezas = p.cantidadPiezas
        prod = (p.reaserrioDetalle?.producto ?? null) as Prod
        m3 = piezas * (Number(prod?.mts3) || 0)
      } else if (l.remanufacturaPaquete) {
        const p = l.remanufacturaPaquete
        codigoQr = p.codigoQr
        piezas = p.cantidadPiezas
        prod = (p.remanufacturaDetalle?.producto ?? null) as Prod
        m3 = piezas * (Number(prod?.mts3) || 0)
      }
      out.push({
        numeroDocumento: d.numeroDocumento,
        fechaHora: d.fechaHora.toISOString(),
        cliente: d.cliente?.trim() ?? '',
        tipoSalida: d.tipoSalida,
        estado: d.estado,
        producto: prod?.nombre ?? '',
        codigoQr,
        piezas,
        m3,
        centroCosto: prod?.centroCosto?.codigo?.trim() ?? '',
      })
    }
  }
  return out
}
