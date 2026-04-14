'use client'

import { useEffect, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CameraOff } from 'lucide-react'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onScan: (text: string) => void
}

/** Id estable por montaje; el DOM se crea al abrir el diálogo (portal Radix), no antes. */
export function PaqueteQrScanner({ open, onOpenChange, onScan }: Props) {
  const readerId = useRef(`reaserrio-qr-${Math.random().toString(36).slice(2, 11)}`).current
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!open) return

    let cancelled = false

    const clearTimer = () => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }

    const stopScanner = () => {
      const s = scannerRef.current
      scannerRef.current = null
      if (s) {
        s.stop().then(() => s.clear()).catch(() => {})
      }
    }

    const tryStart = (attempt: number) => {
      if (cancelled) return
      const el = document.getElementById(readerId)
      if (!el) {
        if (attempt < 80) {
          clearTimer()
          timerRef.current = setTimeout(() => tryStart(attempt + 1), 50)
        }
        return
      }
      clearTimer()

      const html5 = new Html5Qrcode(readerId)
      scannerRef.current = html5

      html5
        .start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 260 } },
          (decodedText) => {
            const t = decodedText?.trim()
            if (!t) return
            onScan(t)
            html5
              .stop()
              .then(() => html5.clear())
              .catch(() => {})
            onOpenChange(false)
          },
          () => {}
        )
        .catch(() => {})
    }

    // El portal del Dialog puede montar el nodo después del primer paint
    timerRef.current = setTimeout(() => tryStart(0), 0)

    return () => {
      cancelled = true
      clearTimer()
      stopScanner()
    }
  }, [open, readerId, onOpenChange, onScan])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Escanear código QR</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Apunte la cámara al código del paquete. Se cerrará al leer correctamente.
          </p>
        </DialogHeader>
        <div className="space-y-3">
          <div
            id={readerId}
            className="mx-auto min-h-[260px] w-full max-w-[320px] overflow-hidden rounded-lg bg-black/80"
          />
          <Button type="button" variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
            <CameraOff className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
