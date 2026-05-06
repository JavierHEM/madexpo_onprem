/** Solo servidor / server actions — no importar desde componentes cliente (usa Prisma). */
import { prisma } from '@/lib/prisma'

export type InventarioOrigenKey = 'aserradero' | 're_aserrío' | 'remanufactura'

export type PaqueteInventarioResuelto = {
  origen: InventarioOrigenKey
  codigoQr: string
  etiqueta: string
  cantidadPiezas: number
  producto: { id: string; nombre: string } | null
  aserrioPaqueteId: string | null
  reaserrioPaqueteId: string | null
  remanufacturaPaqueteId: string | null
}

export type ResolvePaqueteInventarioResult =
  | { ok: true; paquete: PaqueteInventarioResuelto }
  | { ok: false; error: string }

/**
 * Busca por QR o etiqueta a través de módulos.
 * Orden: remanufactura → re-aserrío → aserradero.
 *
 * Un paquete físico puede haber pasado por varios sectores; cada etapa puede tener su propio registro y prefijo
 * (RM-, RE-, o código de aserradero). Solo uno de esos códigos debe estar “vigente” para trazabilidad: al emitir un
 * nuevo QR en producción, el anterior se marca inactivo (salvo estados de salida), cualquiera sea su origen.
 */
export async function resolvePaqueteParaInventario(raw: string): Promise<ResolvePaqueteInventarioResult> {
  const q = raw.trim()
  if (!q) return { ok: false, error: 'Ingrese un código o escanee el QR' }

  let mp = await prisma.remanufacturaPaquete.findFirst({
    where: { codigoQr: q },
    include: { remanufacturaDetalle: { include: { producto: true } } },
  })
  if (!mp) {
    mp = await prisma.remanufacturaPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
      include: { remanufacturaDetalle: { include: { producto: true } } },
    })
  }
  if (mp) {
    const prod = mp.remanufacturaDetalle?.producto
    return {
      ok: true,
      paquete: {
        origen: 'remanufactura',
        codigoQr: mp.codigoQr,
        etiqueta: mp.etiqueta,
        cantidadPiezas: mp.cantidadPiezas,
        producto: prod ? { id: String(prod.id), nombre: prod.nombre } : null,
        aserrioPaqueteId: null,
        reaserrioPaqueteId: null,
        remanufacturaPaqueteId: String(mp.id),
      },
    }
  }

  let rp = await prisma.reaserrioPaquete.findFirst({
    where: { codigoQr: q },
    include: { reaserrioDetalle: { include: { producto: true } } },
    orderBy: { createdAt: 'desc' },
  })
  if (!rp) {
    rp = await prisma.reaserrioPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
      include: { reaserrioDetalle: { include: { producto: true } } },
      orderBy: { createdAt: 'desc' },
    })
  }
  if (rp) {
    const prod = rp.reaserrioDetalle?.producto
    return {
      ok: true,
      paquete: {
        origen: 're_aserrío',
        codigoQr: rp.codigoQr,
        etiqueta: rp.etiqueta,
        cantidadPiezas: rp.cantidadPiezas,
        producto: prod ? { id: String(prod.id), nombre: prod.nombre } : null,
        aserrioPaqueteId: null,
        reaserrioPaqueteId: String(rp.id),
        remanufacturaPaqueteId: null,
      },
    }
  }

  let ap = await prisma.aserrioPaquete.findFirst({
    where: { codigoQr: q },
    include: { aserrioDetalle: { include: { producto: true } } },
  })
  if (!ap) {
    ap = await prisma.aserrioPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
      include: { aserrioDetalle: { include: { producto: true } } },
    })
  }
  if (ap) {
    const prod = ap.aserrioDetalle?.producto
    return {
      ok: true,
      paquete: {
        origen: 'aserradero',
        codigoQr: ap.codigoQr,
        etiqueta: ap.etiqueta,
        cantidadPiezas: ap.cantidadPiezas,
        producto: prod ? { id: String(prod.id), nombre: prod.nombre } : null,
        aserrioPaqueteId: String(ap.id),
        reaserrioPaqueteId: null,
        remanufacturaPaqueteId: null,
      },
    }
  }

  return { ok: false, error: 'Paquete no encontrado' }
}

