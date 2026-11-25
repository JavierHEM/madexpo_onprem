'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PaqueteEtiquetaSheet } from '@/components/aserrio/paquete-etiqueta-sheet'
import {
  getZebraPrintAvailableAction,
  printEtiquetaZplAction,
} from '@/lib/actions/etiqueta-print'
import { formatNumberChile } from '@/lib/format'
import { printPaqueteEtiquetaHtml } from '@/lib/etiqueta-print'
import { parseEtiquetaPaquete } from '@/lib/parse-etiqueta-paquete'

export type PaqueteEtiquetaDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  codigoQr: string
  etiqueta: string
  cantidadPiezas: number
  /** Texto cabecera tipo `2026-03-17 23:15:00`; si no se pasa, solo se deduce de `etiqueta`. */
  fechaProduccion?: string | null
  maquinaNombre?: string | null
  productoNombre?: string | null
  m3?: string | number | null
}

export function PaqueteEtiquetaDialog({
  open,
  onOpenChange,
  codigoQr,
  etiqueta,
  cantidadPiezas,
  fechaProduccion,
  maquinaNombre,
  productoNombre,
  m3,
}: PaqueteEtiquetaDialogProps) {
  const [qrLarge, setQrLarge] = useState<string | null>(null)
  const [qrSmall, setQrSmall] = useState<string | null>(null)
  const [zebraAvailable, setZebraAvailable] = useState(false)
  const [printingZebra, setPrintingZebra] = useState(false)

  const parsed = useMemo(
    () => parseEtiquetaPaquete(etiqueta, codigoQr),
    [etiqueta, codigoQr]
  )

  const mq = (maquinaNombre ?? parsed.mq).trim()
  const cc = parsed.cc.trim()
  const cat = parsed.cat.trim()
  const prod = (productoNombre ?? parsed.prod).trim()
  const codigo = parsed.codigo.trim() || codigoQr.trim()
  const fechaLinea = fechaProduccion?.trim() || '—'

  const m3Str = useMemo(() => {
    if (m3 === undefined || m3 === null || m3 === '') return '—'
    const n = typeof m3 === 'string' ? parseFloat(m3) : m3
    if (Number.isNaN(n)) return '—'
    return formatNumberChile(n, 4)
  }, [m3])

  useEffect(() => {
    if (!open) return
    void getZebraPrintAvailableAction().then(setZebraAvailable)
  }, [open])

  useEffect(() => {
    if (!open || !codigoQr.trim()) {
      setQrLarge(null)
      setQrSmall(null)
      return
    }
    const payload = codigoQr.trim()
    let cancelled = false
    const opts = {
      margin: 1,
      errorCorrectionLevel: 'M' as const,
      color: { dark: '#0a0a0a', light: '#ffffff' },
    }
    import('qrcode')
      .then(({ default: QRCode }) =>
        Promise.all([
          QRCode.toDataURL(payload, { ...opts, width: 400 }),
          QRCode.toDataURL(payload, { ...opts, width: 160 }),
        ])
      )
      .then(([large, small]) => {
        if (!cancelled) {
          setQrLarge(large)
          setQrSmall(small)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrLarge(null)
          setQrSmall(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, codigoQr])

  const piezasVolLine = `${cantidadPiezas} piezas  ${m3Str} m³`

  const sheetProps = {
    codigo,
    mq,
    cc,
    cat,
    prod,
    fechaLinea,
    piezasVolLine,
    qrLarge,
    qrSmall,
  }

  const printData = {
    codigoQr: codigoQr.trim(),
    codigo,
    mq,
    cc,
    cat,
    prod,
    fechaLinea,
    piezasVolLine,
  }

  function handlePrintBrowser() {
    if (!qrLarge || !qrSmall) return
    printPaqueteEtiquetaHtml(sheetProps)
  }

  async function handlePrintZebra() {
    setPrintingZebra(true)
    try {
      const result = await printEtiquetaZplAction(printData)
      if ('error' in result) {
        toast.error(result.error)
        return
      }
      toast.success('Etiqueta enviada a la impresora Zebra.')
    } catch {
      toast.error('Error al enviar la etiqueta a la impresora.')
    } finally {
      setPrintingZebra(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">Etiqueta del paquete</DialogTitle>
        </DialogHeader>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Formato físico <strong className="text-foreground">100×100 mm</strong> con prepicado a{' '}
          <strong className="text-foreground">75 mm</strong>.
          {zebraAvailable
            ? ' La impresión principal usa ZPL nativo (Zebra en red).'
            : ' Configure ZEBRA_PRINTER_HOST en el servidor para imprimir directo en la ZT411.'}
        </p>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Un mismo bien puede transitar por varios sectores; el QR que rige es el del último registro de producción
          aplicable. Si se emite un <strong className="text-foreground">nuevo</strong> código, el anterior queda
          inhabilitado en el sistema.
        </p>

        <div className="mx-auto w-full max-w-[100mm] rounded-lg border border-neutral-200 bg-white p-2 shadow-sm">
          <PaqueteEtiquetaSheet {...sheetProps} preview />
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handlePrintBrowser}
            disabled={!qrLarge || !qrSmall}
          >
            Imprimir (navegador)
          </Button>
          {zebraAvailable ? (
            <Button type="button" onClick={handlePrintZebra} disabled={printingZebra}>
              {printingZebra ? 'Enviando…' : 'Imprimir en Zebra'}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
