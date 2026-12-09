'use client'

import { useMemo, useState } from 'react'
import { Input } from '@/components/ui/input'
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
import { getLocalDateISO } from '@/lib/date'
import { toast } from 'sonner'
import {
  ExportButtons,
  FilterBar,
  FilterField,
  PageHeader,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
import { fmtEntero, fmtFecha, fmtM3Jas, fmtNumero } from '@/lib/formato'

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
      <PageHeader
        title="Detalle de recepción por proveedor"
        description="Listado de guías por proveedor: documento, fecha, predio, cantidad, Mts³ JAS, media y diámetro moda."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} onPdf={exportPdf} disabled={!report || report.filas.length === 0} />}
      />

      <FilterBar>
        <FilterField label="Proveedor" htmlFor="proveedor-reporte">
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
        </FilterField>
        <FilterField label="Fecha inicial" htmlFor="fecha-desde">
          <Input
            id="fecha-desde"
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="w-40"
          />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="fecha-hasta">
          <Input
            id="fecha-hasta"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="w-40"
            min={fechaDesde || undefined}
          />
        </FilterField>
      </FilterBar>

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
        <TableShell>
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
                <TableEmptyRow colSpan={7}>Sin registros en el período seleccionado.</TableEmptyRow>
              ) : (
                <>
                  {report.filas.map((f) => (
                    <TableRow key={`${f.numeroDocumento}-${f.fecha}`}>
                      <TableCell className="font-medium">{f.numeroDocumento}</TableCell>
                      <TableCell>{fmtFecha(f.fecha)}</TableCell>
                      <TableCell>{f.predio}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {fmtEntero(f.cantidadTrozos)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {fmtM3Jas(f.mts3Jas)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {fmtNumero(f.media, 3)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{f.diametroModa}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                    <TableCell colSpan={3}>Totales</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtEntero(report.totales.cantidadTrozos)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtM3Jas(report.totales.mts3Jas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtNumero(report.totales.media, 3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {report.totales.diametroModa}
                    </TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </TableShell>
      ) : null}
    </div>
  )
}
