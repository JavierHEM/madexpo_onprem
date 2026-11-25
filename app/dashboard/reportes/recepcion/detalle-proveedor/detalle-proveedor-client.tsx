'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  buildRecepcionDetalleProveedorReport,
  formatRecepcionDetalleProveedorDateRange,
  formatRecepcionDetalleProveedorPeriodo,
} from '@/lib/recepcion-detalle-proveedor-report'
import type {
  ProveedorReportOption,
  RecepcionMensualSourceRow,
} from '@/lib/server/recepciones-report-data'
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

export function DetalleProveedorReportClient({
  rows,
  proveedores,
}: {
  rows: RecepcionMensualSourceRow[]
  proveedores: ProveedorReportOption[]
}) {
  const defaults = getDefaultMonthRange()
  const [proveedorId, setProveedorId] = useState('')
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const proveedor = useMemo(
    () => proveedores.find((p) => p.id === proveedorId) ?? null,
    [proveedores, proveedorId]
  )

  const report = useMemo(() => {
    if (!proveedor) return null
    return buildRecepcionDetalleProveedorReport(rows, proveedor, fechaDesde, fechaHasta)
  }, [rows, proveedor, fechaDesde, fechaHasta])

  function validateRange(): boolean {
    if (!proveedor) {
      toast.error('Seleccione un proveedor para generar el reporte.')
      return false
    }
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
    if (!validateRange() || !proveedor) return
    if (!report || report.filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      (await import('@/lib/recepcion-detalle-proveedor-export')).exportRecepcionDetalleProveedorExcel(rows, proveedor, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  async function exportPdf() {
    if (!validateRange() || !proveedor) return
    if (!report || report.filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      await (await import('@/lib/recepcion-detalle-proveedor-export-pdf')).exportRecepcionDetalleProveedorPdf(rows, proveedor, fechaDesde, fechaHasta)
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
            Detalle de recepción por proveedor
          </h1>
          <p className="mt-1 text-muted-foreground">
            Listado de guías por proveedor: documento, fecha, predio, cantidad, Mts³ JAS, media y
            diámetro moda.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-[240px] flex-col gap-1">
            <Label htmlFor="proveedor-reporte">Proveedor</Label>
            <Select value={proveedorId} onValueChange={setProveedorId}>
              <SelectTrigger id="proveedor-reporte" className="w-full sm:w-72">
                <SelectValue placeholder="Seleccione proveedor..." />
              </SelectTrigger>
              <SelectContent>
                {proveedores.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
          <Button type="button" variant="outline" onClick={exportExcel} disabled={!proveedor}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button type="button" onClick={exportPdf} disabled={!proveedor}>
            <FileText className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
        </div>
      </div>

      {proveedor && report ? (
        <section className="rounded-lg border bg-card p-4 sm:p-5">
          <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-lg font-semibold text-foreground">{proveedor.nombre}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatRecepcionDetalleProveedorPeriodo(report.fechaDesde, report.fechaHasta)}
              </p>
            </div>
            <p className="font-mono text-sm text-muted-foreground">RUT: {proveedor.rut}</p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {formatRecepcionDetalleProveedorDateRange(fechaDesde, fechaHasta)}
          </p>
        </section>
      ) : (
        <section className="rounded-lg border border-dashed bg-muted/10 px-4 py-8 text-center text-sm text-muted-foreground">
          Seleccione un proveedor y rango de fechas para ver el detalle de recepciones.
        </section>
      )}

      {proveedor && report ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº documento</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Predio</TableHead>
                <TableHead className="text-right">Cant. trozos</TableHead>
                <TableHead className="text-right">Mts³ JAS</TableHead>
                <TableHead className="text-right">Media</TableHead>
                <TableHead className="text-right">Diám. medio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.filas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No hay recepciones para el proveedor y período seleccionados.
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {report.filas.map((f) => (
                    <TableRow key={`${f.numeroDocumento}-${f.fecha}`}>
                      <TableCell className="font-medium">{f.numeroDocumento}</TableCell>
                      <TableCell>{formatDateCL(f.fecha)}</TableCell>
                      <TableCell>{f.predio}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumberChile(f.cantidadTrozos)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumberChile(f.mts3Jas, 3)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumberChile(f.media, 3)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{f.diametroModa}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="border-t-2 bg-muted/30 font-semibold">
                    <TableCell colSpan={3}>Totales</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(report.totales.cantidadTrozos)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(report.totales.mts3Jas, 3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(report.totales.media, 3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {report.totales.diametroModa}
                    </TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  )
}
