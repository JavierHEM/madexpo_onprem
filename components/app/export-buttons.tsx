'use client'

import { useState } from 'react'
import { Download, FileText, Loader2, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

type Accion = () => void | Promise<void>
type Clave = 'excel' | 'pdf' | 'print'

interface ExportButtonsProps {
  onExcel?: Accion
  onPdf?: Accion
  onPrint?: Accion
  disabled?: boolean
}

export function ExportButtons({ onExcel, onPdf, onPrint, disabled }: ExportButtonsProps) {
  const [ejecutando, setEjecutando] = useState<Clave | null>(null)

  async function ejecutar(clave: Clave, accion: Accion) {
    setEjecutando(clave)
    try {
      await accion()
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    } finally {
      setEjecutando(null)
    }
  }

  const icono = (clave: Clave, Normal: typeof Download) =>
    ejecutando === clave ? <Loader2 className="animate-spin" aria-hidden /> : <Normal aria-hidden />

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      {onExcel ? (
        <Button type="button" variant="outline" onClick={() => void ejecutar('excel', onExcel)} disabled={disabled || ejecutando === 'excel'}>
          {icono('excel', Download)}
          Exportar Excel
        </Button>
      ) : null}
      {onPdf ? (
        <Button type="button" onClick={() => void ejecutar('pdf', onPdf)} disabled={disabled || ejecutando === 'pdf'}>
          {icono('pdf', FileText)}
          Exportar PDF
        </Button>
      ) : null}
      {onPrint ? (
        <Button type="button" variant="outline" onClick={() => void ejecutar('print', onPrint)} disabled={disabled || ejecutando === 'print'}>
          {icono('print', Printer)}
          Imprimir
        </Button>
      ) : null}
    </div>
  )
}
