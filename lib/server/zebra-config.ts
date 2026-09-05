import type { ZebraDpi } from '@/lib/etiqueta-zpl'

export type ZebraPrinterConfig = {
  host: string
  port: number
  dpi: ZebraDpi
}

export function getZebraPrinterConfig(): ZebraPrinterConfig | null {
  const host = process.env.ZEBRA_PRINTER_HOST?.trim()
  if (!host) return null

  const portRaw = process.env.ZEBRA_PRINTER_PORT?.trim() || '9100'
  const port = Number.parseInt(portRaw, 10)
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error('ZEBRA_PRINTER_PORT inválido')
  }

  const dpiRaw = process.env.ZEBRA_PRINTER_DPI?.trim() || '203'
  const dpi = dpiRaw === '300' ? 300 : 203

  return { host, port, dpi }
}

export function isZebraPrintEnabled(): boolean {
  return getZebraPrinterConfig() !== null
}
