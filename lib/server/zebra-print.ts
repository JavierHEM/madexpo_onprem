import net from 'node:net'
import type { ZebraPrinterConfig } from '@/lib/server/zebra-config'

const DEFAULT_TIMEOUT_MS = 12_000

/**
 * Envía ZPL a impresora Zebra por TCP (puerto raw 9100).
 * Requiere que el servidor SIGO esté en la misma red que la impresora.
 */
export function sendZplToPrinter(
  zpl: string,
  config: Pick<ZebraPrinterConfig, 'host' | 'port'>,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: config.host, port: config.port })

    const fail = (err: Error) => {
      socket.destroy()
      reject(err)
    }

    socket.setTimeout(timeoutMs)
    socket.on('timeout', () => fail(new Error('Tiempo de espera agotado al conectar con la impresora Zebra')))
    socket.on('error', fail)

    socket.on('connect', () => {
      socket.write(zpl, 'utf8', (writeErr) => {
        if (writeErr) {
          fail(writeErr)
          return
        }
        socket.end()
      })
    })

    socket.on('close', () => resolve())
  })
}
