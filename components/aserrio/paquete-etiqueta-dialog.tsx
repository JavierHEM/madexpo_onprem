'use client'

import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatNumberChile } from '@/lib/format'
import { parseEtiquetaPaquete } from '@/lib/parse-etiqueta-paquete'
import { cn } from '@/lib/utils'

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

/**
 * Etiqueta Madexpo 100×100 mm: parte superior (QR grande + datos) y talón inferior (QR chico + pills),
 * separados por línea discontinua para retiro del talón.
 */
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
    const onBeforePrint = () => {
      document.documentElement.classList.add('printing-etiqueta')
      document.body.classList.add('printing-etiqueta')
    }
    const onAfterPrint = () => {
      document.documentElement.classList.remove('printing-etiqueta')
      document.body.classList.remove('printing-etiqueta')
    }
    window.addEventListener('beforeprint', onBeforePrint)
    window.addEventListener('afterprint', onAfterPrint)
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint)
      window.removeEventListener('afterprint', onAfterPrint)
      document.documentElement.classList.remove('printing-etiqueta')
      document.body.classList.remove('printing-etiqueta')
    }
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
    Promise.all([
      QRCode.toDataURL(payload, { ...opts, width: 400 }),
      QRCode.toDataURL(payload, { ...opts, width: 160 }),
    ])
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="etiqueta-print-dialog max-h-[90vh] max-w-2xl overflow-y-auto print:max-h-none print:max-w-none print:overflow-visible print:border-0 print:bg-white print:shadow-none [&>button]:opacity-100 [&>button]:text-foreground [&>button]:hover:bg-white/10 [&>button]:hover:text-foreground [&>button[data-state=open]]:!text-foreground">
        <DialogHeader className="print:hidden">
          <DialogTitle className="text-foreground">Etiqueta del paquete</DialogTitle>
        </DialogHeader>

        <p className="print:hidden text-xs leading-relaxed text-muted-foreground">
          Un mismo bien puede transitar por varios sectores; el QR que rige es el del último registro de producción
          aplicable. Si se emite un <strong className="text-foreground">nuevo</strong> código, el anterior queda
          inhabilitado en el sistema, sin importar si ese paquete había sido generado en aserradero, re-aserrío o
          remanufactura.
        </p>

        <div
          className="etiqueta-print-sheet etiqueta-madexpo-root flex flex-col rounded-lg border border-neutral-200 bg-white text-neutral-950 shadow-sm dark:bg-white dark:text-neutral-950"
          data-etiqueta-print
        >
          {/* Zona principal ~75 % */}
          <div className="etiqueta-madexpo-upper flex min-h-0 flex-[3] flex-col gap-2 border-b-2 border-dashed border-neutral-400 pb-3 print:gap-[1.5mm] print:pb-[2mm]">
            <div className="flex items-start justify-between gap-2 print:gap-[2mm]">
              <span className="text-base font-bold tracking-tight text-neutral-950 print:text-[11pt]">
                Madexpo
              </span>
              <div className="text-right text-[11px] leading-tight text-neutral-600 print:text-[6.5pt] print:text-neutral-600">
                <div>Fecha Producción</div>
                <div className="font-mono text-neutral-950 print:text-[7.5pt] print:text-neutral-950">
                  {fechaLinea}
                </div>
              </div>
            </div>

            <div className="etiqueta-madexpo-main-row flex min-h-[180px] flex-1 gap-3 print:min-h-0 print:gap-[2mm]">
              <div className="min-w-0 flex-1 space-y-1 text-sm print:space-y-[1mm] print:text-[7.5pt] print:leading-snug">
                <p className="text-base font-bold text-neutral-950 print:text-[10pt]">{codigo}</p>
                {mq ? (
                  <p className="font-semibold uppercase tracking-wide text-neutral-900 print:text-[8pt]">
                    {mq}
                  </p>
                ) : null}
                {cc ? <p className="text-neutral-900 print:text-[7.5pt]">{cc}</p> : null}
                {cat ? <p className="text-neutral-900 print:text-[7.5pt]">{cat}</p> : null}
                <p className="pt-1 text-base font-bold text-neutral-950 print:pt-[1mm] print:text-[9pt]">
                  {piezasVolLine}
                </p>
              </div>
              <div className="flex w-[44%] max-w-[220px] flex-shrink-0 flex-col items-center justify-start print:w-[38mm] print:max-w-none">
                {qrLarge ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={qrLarge}
                    alt=""
                    width={400}
                    height={400}
                    className="etiqueta-print-qr-lg h-[min(200px,32vw)] w-[min(200px,32vw)] rounded border border-dashed border-neutral-300 bg-white object-contain p-1 print:h-[36mm] print:w-[36mm] print:rounded-[1mm] print:p-[0.5mm]"
                  />
                ) : (
                  <p className="text-center text-xs text-neutral-600 print:hidden">Generando QR…</p>
                )}
              </div>
            </div>

            <div className="etiqueta-madexpo-producto rounded-md border-2 border-slate-300 bg-slate-50/80 px-3 py-2.5 text-center print:rounded-[1.5mm] print:border-[0.35mm] print:px-[2mm] print:py-[2mm]">
              <p className="text-lg font-bold leading-snug text-black print:text-[13pt] print:leading-tight">
                {prod || '—'}
              </p>
            </div>
          </div>

          {/* Talón ~25 %: segundo QR */}
          <div className="etiqueta-madexpo-stub flex min-h-[120px] flex-1 flex-col gap-2 pt-3 print:min-h-0 print:flex-[1] print:gap-[1.5mm] print:pt-[2mm]">
            <div className="flex flex-1 gap-3 print:gap-[2mm]">
              <div className="flex w-[100px] flex-shrink-0 flex-col items-center gap-1 print:w-[22mm]">
                {qrSmall ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={qrSmall}
                    alt=""
                    width={160}
                    height={160}
                    className="etiqueta-print-qr-sm h-24 w-24 rounded border border-dashed border-neutral-300 bg-white object-contain p-0.5 print:h-[16mm] print:w-[16mm] print:rounded-[0.8mm]"
                  />
                ) : null}
                <p className="font-mono text-[11px] font-medium text-neutral-950 print:text-[6.5pt] print:text-neutral-950">
                  {codigo}
                </p>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 print:gap-[1mm]">
                <EtiquetaPill
                  label="Centro Costo"
                  value={cc || '—'}
                />
                <EtiquetaPill label="Máquina" value={mq || '—'} />
                <EtiquetaPill label="Nombre Producto" value={prod || '—'} emphasize />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 print:hidden">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          <Button type="button" onClick={() => window.print()}>
            Imprimir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function EtiquetaPill({
  label,
  value,
  emphasize,
}: {
  label: string
  value: string
  emphasize?: boolean
}) {
  return (
    <div className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-right text-[11px] leading-tight text-neutral-950 shadow-sm print:rounded-[1mm] print:border-[0.25mm] print:px-[2mm] print:py-[1mm] print:text-[6.5pt]">
      <span className="text-neutral-600 print:text-neutral-600">{label} </span>
      <span
        className={cn(
          'break-words font-semibold text-neutral-950 print:text-neutral-950',
          emphasize && 'text-sm print:text-[8pt] print:font-bold'
        )}
      >
        {value}
      </span>
    </div>
  )
}
