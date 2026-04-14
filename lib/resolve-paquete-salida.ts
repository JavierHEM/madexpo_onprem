/** Solo servidor / server actions — no importar desde componentes cliente (usa Prisma). */
import { prisma } from '@/lib/prisma'
import { PAQUETE_ESTADO_SALIDA, type SalidaOrigenKey } from '@/lib/salida-constants'

export type PaqueteResuelto = {
  origen: SalidaOrigenKey
  aserrioPaqueteId: string | null
  reaserrioPaqueteId: string | null
  remanufacturaPaqueteId: string | null
  codigoQr: string
  etiqueta: string
}

function estaBloqueadoParaSalida(estado: string | null | undefined): boolean {
  const e = (estado ?? '').toLowerCase()
  return e === PAQUETE_ESTADO_SALIDA || e === 'vendido' || e === 'inactivo' || e === 'anulado'
}

export type ResolvePaqueteResult =
  | { ok: true; paquete: PaqueteResuelto }
  | { ok: false; error: string }

/** Busca por QR o etiqueta: aserradero → re-aserrío → remanufactura. */
export async function resolvePaqueteParaSalida(raw: string): Promise<ResolvePaqueteResult> {
  const q = raw.trim()
  if (!q) return { ok: false, error: 'Ingrese un código o escanee el QR' }

  let pak = await prisma.aserrioPaquete.findFirst({
    where: { codigoQr: q },
  })
  if (!pak) {
    pak = await prisma.aserrioPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
    })
  }
  if (pak) {
    if (estaBloqueadoParaSalida(pak.estado)) {
      return { ok: false, error: 'Este paquete no está disponible para salida (ya salió o está inactivo)' }
    }
    return {
      ok: true,
      paquete: {
        origen: 'aserradero',
        aserrioPaqueteId: String(pak.id),
        reaserrioPaqueteId: null,
        remanufacturaPaqueteId: null,
        codigoQr: pak.codigoQr,
        etiqueta: pak.etiqueta,
      },
    }
  }

  let rp = await prisma.reaserrioPaquete.findFirst({ where: { codigoQr: q } })
  if (!rp) {
    rp = await prisma.reaserrioPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
    })
  }
  if (rp) {
    if (estaBloqueadoParaSalida(rp.estado)) {
      return { ok: false, error: 'Este paquete no está disponible para salida (ya salió o está inactivo)' }
    }
    return {
      ok: true,
      paquete: {
        origen: 're_aserrío',
        aserrioPaqueteId: null,
        reaserrioPaqueteId: String(rp.id),
        remanufacturaPaqueteId: null,
        codigoQr: rp.codigoQr,
        etiqueta: rp.etiqueta,
      },
    }
  }

  let mp = await prisma.remanufacturaPaquete.findFirst({ where: { codigoQr: q } })
  if (!mp) {
    mp = await prisma.remanufacturaPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
    })
  }
  if (mp) {
    if (estaBloqueadoParaSalida(mp.estado)) {
      return { ok: false, error: 'Este paquete no está disponible para salida (ya salió o está inactivo)' }
    }
    return {
      ok: true,
      paquete: {
        origen: 'remanufactura',
        aserrioPaqueteId: null,
        reaserrioPaqueteId: null,
        remanufacturaPaqueteId: String(mp.id),
        codigoQr: mp.codigoQr,
        etiqueta: mp.etiqueta,
      },
    }
  }

  return { ok: false, error: 'Paquete no encontrado' }
}
