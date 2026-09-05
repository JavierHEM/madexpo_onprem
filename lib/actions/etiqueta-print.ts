'use server'

import { buildPaqueteEtiquetaZpl } from '@/lib/etiqueta-zpl'
import type { PaqueteEtiquetaPrintData } from '@/lib/etiqueta-print-data'
import { requireAuth } from '@/lib/server/auth-guard'
import { getZebraPrinterConfig } from '@/lib/server/zebra-config'
import { sendZplToPrinter } from '@/lib/server/zebra-print'

export type PrintEtiquetaZplResult = { ok: true } | { error: string }

export async function printEtiquetaZplAction(
  data: PaqueteEtiquetaPrintData
): Promise<PrintEtiquetaZplResult> {
  await requireAuth()

  const config = getZebraPrinterConfig()
  if (!config) {
    return {
      error:
        'Impresora Zebra no configurada. Defina ZEBRA_PRINTER_HOST en el servidor (IP de la ZT411 en red).',
    }
  }

  if (!data.codigoQr?.trim() && !data.codigo?.trim()) {
    return { error: 'Falta el código QR del paquete.' }
  }

  const zpl = buildPaqueteEtiquetaZpl(data, { dpi: config.dpi })

  try {
    await sendZplToPrinter(zpl, config)
    return { ok: true }
  } catch (err) {
    console.error('[printEtiquetaZplAction]', {
      host: config.host,
      port: config.port,
      err,
    })
    return {
      error: `No se pudo imprimir en la Zebra (${config.host}:${config.port}). Verifique red, IP y que el puerto 9100 esté accesible.`,
    }
  }
}

/** Indica si el servidor tiene configurada impresión Zebra (para UI). */
export async function getZebraPrintAvailableAction(): Promise<boolean> {
  try {
    await requireAuth()
    return getZebraPrinterConfig() !== null
  } catch {
    return false
  }
}
