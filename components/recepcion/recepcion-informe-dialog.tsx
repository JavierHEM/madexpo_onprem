'use client'

import { useEffect, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { RecepcionRow } from '@/lib/recepcion-types'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { exportRecepcionInformeExcel } from '@/lib/recepcion-export'
import { Download, Printer } from 'lucide-react'

function fmtMedida(m: string) {
  const s = String(m).trim()
  if (s.includes('"')) return s
  return `${s}"`
}

function MetaField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/80 bg-muted/20 px-3 py-2 print:rounded-none print:border-neutral-300 print:bg-white print:px-2 print:py-1.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground print:text-[8pt] print:text-neutral-500">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-foreground print:text-[10pt] print:text-black">
        {value || '—'}
      </p>
    </div>
  )
}

export function RecepcionInformeDialog({
  open,
  onOpenChange,
  row,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  row: RecepcionRow | null
}) {
  useEffect(() => {
    const onBeforePrint = () => document.body.classList.add('printing-recepcion-informe')
    const onAfterPrint = () => document.body.classList.remove('printing-recepcion-informe')
    window.addEventListener('beforeprint', onBeforePrint)
    window.addEventListener('afterprint', onAfterPrint)
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint)
      window.removeEventListener('afterprint', onAfterPrint)
      document.body.classList.remove('printing-recepcion-informe')
    }
  }, [])

  const totales = useMemo(() => {
    if (!row) return { cant: 0, cantRej: 0, m3: 0, m3Rej: 0 }
    let cant = 0
    let cantRej = 0
    for (const d of row.detalles) {
      cant += d.cantidad
      cantRej += d.cantidadRechazo
    }
    return { cant, cantRej, m3: row.m3Jas, m3Rej: row.m3Rechazo }
  }, [row])

  if (!row) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="recepcion-informe-dialog max-h-[92vh] overflow-y-auto sm:max-w-3xl print:max-h-none print:overflow-visible print:border-0 print:bg-white print:shadow-none">
        <DialogHeader className="print:hidden">
          <DialogTitle>Informe de recepción — Guía N° {row.numeroGuia}</DialogTitle>
        </DialogHeader>

        <article className="recepcion-informe-sheet space-y-5" data-recepcion-informe-print>
          <header className="border-b border-border pb-4 print:border-neutral-400 print:pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary print:text-[9pt] print:text-black">
                  SIGO Madexpo
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight print:text-[14pt] print:text-black">
                  Informe de recepción de trozos
                </h2>
              </div>
              <div className="text-right text-sm print:text-[9pt]">
                <p className="font-mono font-semibold print:text-black">ID {row.id}</p>
                <p className="text-muted-foreground print:text-neutral-600">
                  Emitido: {formatDateCL(getLocalDateISO())}
                </p>
              </div>
            </div>
          </header>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-2">
            <MetaField label="Fecha recepción" value={formatDateCL(row.fecha)} />
            <MetaField label="N° Guía" value={row.numeroGuia} />
            <MetaField label="Tipo de madera" value={row.tipoMadera ?? '—'} />
            <MetaField label="Proveedor" value={row.proveedor?.nombre ?? '—'} />
            <MetaField label="Predio" value={row.predio?.nombre ?? '—'} />
            <MetaField label="Patente" value={row.patente ?? '—'} />
            <MetaField label="Chofer" value={row.chofer ?? '—'} />
            <MetaField label="M³ JAS aceptados" value={formatNumberChile(row.m3Jas, 4)} />
            <MetaField label="M³ JAS rechazados" value={formatNumberChile(row.m3Rechazo, 5)} />
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground print:mb-1 print:text-[9pt] print:text-neutral-600">
              Detalle por medida / trozo
            </h3>
            <div className="overflow-hidden rounded-lg border print:rounded-none print:border-neutral-400">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50 print:bg-neutral-100">
                    <TableHead className="text-xs print:text-[8pt]">Medida</TableHead>
                    <TableHead className="text-xs print:text-[8pt]">Trozo</TableHead>
                    <TableHead className="text-right text-xs print:text-[8pt]">Cant.</TableHead>
                    <TableHead className="text-right text-xs print:text-[8pt]">M³ JAS</TableHead>
                    <TableHead className="text-right text-xs print:text-[8pt]">Rech.</TableHead>
                    <TableHead className="text-right text-xs print:text-[8pt]">M³ rech.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {row.detalles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground print:text-[9pt]">
                        Sin líneas de detalle registradas.
                      </TableCell>
                    </TableRow>
                  ) : (
                    row.detalles.map((d, i) => (
                      <TableRow key={`${row.id}-${i}`} className="print:text-[9pt]">
                        <TableCell>{fmtMedida(d.medida)}</TableCell>
                        <TableCell>{d.nombre}</TableCell>
                        <TableCell className="text-right tabular-nums">{d.cantidad}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNumberChile(parseFloat(d.mts3), 4)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{d.cantidadRechazo}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatNumberChile(parseFloat(d.mts3Rechazo), 5)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                  {row.detalles.length > 0 && (
                    <TableRow className="border-t-2 bg-muted/30 font-semibold print:bg-neutral-100 print:text-[9pt]">
                      <TableCell colSpan={2} className="text-right">
                        Totales
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{totales.cant}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumberChile(totales.m3, 4)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{totales.cantRej}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumberChile(totales.m3Rej, 5)}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </section>

          {row.observaciones?.trim() ? (
            <section className="rounded-lg border border-dashed border-border bg-muted/10 px-4 py-3 print:rounded-none print:border-neutral-400 print:bg-white print:px-3 print:py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground print:text-[8pt]">
                Observaciones
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm print:text-[10pt] print:text-black">
                {row.observaciones}
              </p>
            </section>
          ) : null}

          <footer className="border-t border-border pt-3 text-xs text-muted-foreground print:border-neutral-300 print:pt-2 print:text-[8pt] print:text-neutral-500">
            Documento generado desde SIGO Madexpo — Recepción de trozos. Uso interno Madexpo.
          </footer>
        </article>

        <div className="flex flex-wrap justify-end gap-2 print:hidden">
          <Button type="button" variant="outline" onClick={() => exportRecepcionInformeExcel(row)}>
            <Download className="mr-2 h-4 w-4" />
            Descargar Excel
          </Button>
          <Button
            type="button"
            onClick={() => {
              document.body.classList.add('printing-recepcion-informe')
              window.print()
              window.setTimeout(() => document.body.classList.remove('printing-recepcion-informe'), 500)
            }}
          >
            <Printer className="mr-2 h-4 w-4" />
            Imprimir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
