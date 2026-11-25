'use server'

import { z } from 'zod'
import { buildPaqueteEtiquetaZpl } from '@/lib/etiqueta-zpl'
import type { PaqueteEtiquetaPrintData } from '@/lib/etiqueta-print-data'
import { requireCanEdit } from '@/lib/server/auth-guard'
import { getZebraPrinterConfig } from '@/lib/server/zebra-config'
import { sendZplToPrinter } from '@/lib/server/zebra-print'

export type PrintEtiquetaZplResult = { ok: true } | { error: string }

/**
 * Los datos de la etiqueta los arma el cliente (5 vistas distintas: aserrío, re-aserrío,
 * remanufactura y consulta QR, cada una con sus propios campos), por lo que aquí se valida
 * estrictamente tipo y largo. Cualquier `^` / `~` se escapa en `escapeZplField` (etiqueta-zpl.ts).
 */
const printDataSchema = z
  .object({
    codigoQr: z.string().max(200),
    codigo: z.string().max(200),
    mq: z.string().max(100),
    cc: z.string().max(100),
    cat: z.string().max(100),
    prod: z.string().max(200),
    fechaLinea: z.string().max(60),
    piezasVolLine: z.string().max(80),
  })
  .strict()

export async function printEtiquetaZplAction(
  input: PaqueteEtiquetaPrintData
): Promise<PrintEtiquetaZplResult> {
  try {
    await requireCanEdit()
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'No autorizado' }
  }

  const parsed = printDataSchema.safeParse(input)
  if (!parsed.success) {
    return { error: 'Datos de etiqueta inválidos.' }
  }
  const data: PaqueteEtiquetaPrintData = parsed.data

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
    await requireCanEdit()
    return getZebraPrinterConfig() !== null
  } catch {
    return false
  }
}
