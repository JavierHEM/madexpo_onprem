'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  buildAserrioProduccionDetalleReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
} from '@/lib/aserrio-produccion-detalle-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { ArrowLeft, Download, FileText } from 'lucide-react'
import { toast } from 'sonner'

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

export function DetalleAserraderoReportClient({ rows }: { rows: AserrioProduccionReportRow[] }) {
  const defaults = getDefaultMonthRange()
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const report = useMemo(
    () => buildAserrioProduccionDetalleReport(rows, fechaDesde, fechaHasta),
    [rows, fechaDesde, fechaHasta]
  )

  function validateRange(): boolean {
    if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) {
      toast.error('La fecha inicial no puede ser posterior a la fecha final.')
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
      (await import('@/lib/aserrio-produccion-detalle-export')).exportAserrioProduccionDetalleExcel(rows, fechaDesde, fechaHasta)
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
      await (await import('@/lib/aserrio-produccion-detalle-export-pdf')).exportAserrioProduccionDetallePdf(rows, fechaDesde, fechaHasta)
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
            Detalle de producción en aserradero
          </h1>
          <p className="mt-1 text-muted-foreground">
            Registro a registro: fecha, turno, máquina, producto, piezas, m³, paquete y motivos de
            producción parcial.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="fecha-desde">Fecha inicial</Label>
            <Input
              id="fecha-desde"
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="fecha-hasta">Fecha final</Label>
            <Input
              id="fecha-hasta"
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-40"
              min={fechaDesde || undefined}
            />
          </div>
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

      <section className="rounded-lg border bg-card p-4">
        <p className="text-sm font-medium text-foreground">
          {formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatAserrioReportDateRange(fechaDesde, fechaHasta)} · {report.totales.registros}{' '}
          registros
        </p>
      </section>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Turno</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Medida</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="text-right">m³</TableHead>
              <TableHead className="text-right">Dif.</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>QR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  No hay producción para el período seleccionado.
                </TableCell>
              </TableRow>
            ) : (
              <>
                {report.filas.map((f, i) => (
                  <TableRow key={`${f.fecha}-${f.maquina}-${f.producto}-${i}`}>
                    <TableCell>{formatDateCL(f.fecha)}</TableCell>
                    <TableCell>{f.turno}</TableCell>
                    <TableCell>{f.maquina}</TableCell>
                    <TableCell className="max-w-[160px] truncate">{f.producto}</TableCell>
                    <TableCell>{f.medida}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.piezas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.mts3, 3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{f.diferencia}</TableCell>
                    <TableCell className="max-w-[120px] truncate text-xs">{f.motivo}</TableCell>
                    <TableCell className="max-w-[100px] truncate font-mono text-xs">
                      {f.codigoQr}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 bg-muted/30 font-semibold">
                  <TableCell colSpan={5}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.piezas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.mts3, 3)}
                  </TableCell>
                  <TableCell colSpan={3}>{report.totales.registros} registros</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
