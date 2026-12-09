'use client'

import { useMemo, useState } from 'react'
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
  buildAserrioProduccionDetalleReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
} from '@/lib/aserrio-produccion-detalle-report'
import type { AserrioProduccionReportRow } from '@/lib/server/aserrio-report-data'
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
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'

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
      <PageHeader
        title="Detalle de producción en aserradero"
        description="Registro a registro: fecha, turno, máquina, producto, piezas, m³, paquete y motivos de producción parcial."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} onPdf={exportPdf} disabled={report.filas.length === 0} />}
      />

      <FilterBar>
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

      <section className="rounded-lg border bg-card p-4">
        <p className="text-sm font-medium text-foreground">
          {formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatAserrioReportDateRange(fechaDesde, fechaHasta)} · {fmtEntero(report.totales.registros)}{' '}
          registros
        </p>
      </section>

      <TableShell>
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
              <TableEmptyRow colSpan={10}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              <>
                {report.filas.map((f, i) => (
                  <TableRow key={`${f.fecha}-${f.maquina}-${f.producto}-${i}`}>
                    <TableCell>{fmtFecha(f.fecha)}</TableCell>
                    <TableCell>{f.turno}</TableCell>
                    <TableCell>{f.maquina}</TableCell>
                    <TableCell className="max-w-[160px] truncate">{f.producto}</TableCell>
                    <TableCell>{f.medida}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtEntero(f.piezas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtM3(f.mts3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{f.diferencia}</TableCell>
                    <TableCell className="max-w-[120px] truncate text-xs">{f.motivo}</TableCell>
                    <TableCell className="max-w-[100px] truncate font-mono text-xs">
                      {f.codigoQr}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell colSpan={5}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtEntero(report.totales.piezas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtM3(report.totales.mts3)}
                  </TableCell>
                  <TableCell colSpan={3}>{fmtEntero(report.totales.registros)} registros</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  )
}
