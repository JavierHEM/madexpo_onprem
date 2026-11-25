'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  buildRecepcionResumenMensualReport,
  formatRecepcionMensualDateRange,
} from '@/lib/recepcion-resumen-mensual-report'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { ArrowLeft, Download, FileText } from 'lucide-react'
import { toast } from 'sonner'

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

export function ResumenMensualReportClient({ rows }: { rows: RecepcionMensualSourceRow[] }) {
  const defaults = getDefaultMonthRange()
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const report = useMemo(
    () => buildRecepcionResumenMensualReport(rows, fechaDesde, fechaHasta),
    [rows, fechaDesde, fechaHasta]
  )

  function validateRange(): boolean {
    if (!fechaDesde || !fechaHasta) return true
    if (fechaDesde > fechaHasta) {
      toast.error('La fecha inicial no puede ser posterior a la fecha final.')
      return false
    }
    const diff = Math.abs(new Date(fechaHasta).getTime() - new Date(fechaDesde).getTime())
    if (Math.ceil(diff / (1000 * 60 * 60 * 24)) > 366) {
      toast.error('El rango de fechas no puede superar un año.')
      return false
    }
    return true
  }

  async function exportExcel() {
    if (!validateRange()) return
    if (report.filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      (await import('@/lib/recepcion-resumen-mensual-export')).exportRecepcionResumenMensualExcel(rows, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  async function exportPdf() {
    if (!validateRange()) return
    if (report.filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      await (await import('@/lib/recepcion-resumen-mensual-export-pdf')).exportRecepcionResumenMensualPdf(rows, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
          <Link href="/dashboard/reportes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a reportes
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Resumen de recepción mensual
          </h1>
          <p className="mt-1 text-muted-foreground">
            Vista resumida por proveedor: nombre, RUT, Mts³ JAS y diámetro medio (moda).
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha inicial</span>
            <Input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha final</span>
            <Input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-40"
              min={fechaDesde || undefined}
            />
          </div>
          <p className="pb-2 text-sm text-muted-foreground">
            {formatRecepcionMensualDateRange(fechaDesde, fechaHasta)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={exportExcel}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button type="button" onClick={exportPdf}>
            <FileText className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead className="text-right">Mts³ JAS</TableHead>
              <TableHead>RUT</TableHead>
              <TableHead className="text-right">Diám. medio</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                  No hay recepciones para el período seleccionado.
                </TableCell>
              </TableRow>
            ) : (
              <>
                {report.filas.map((f) => (
                  <TableRow key={`${f.proveedor}-${f.rut}`}>
                    <TableCell className="font-medium">{f.proveedor}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.mts3Jas, 3)}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{f.rut}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.diametroModa}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 bg-muted/30 font-semibold">
                  <TableCell>Total mensual</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.mts3Jas, 3)}
                  </TableCell>
                  <TableCell />
                  <TableCell className="text-right tabular-nums">
                    {report.totales.diametroModa}
                  </TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
