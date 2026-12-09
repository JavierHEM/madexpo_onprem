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
  buildRecepcionMensualReport,
  formatRecepcionMensualDateRange,
} from '@/lib/recepcion-mensual-report'
import type { RecepcionMensualSourceRow } from '@/lib/server/recepciones-report-data'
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
import { fmtEntero, fmtM3Jas, fmtNumero } from '@/lib/formato'

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

export function MensualProveedorReportClient({
  rows,
  largoNominal,
}: {
  rows: RecepcionMensualSourceRow[]
  largoNominal: number
}) {
  const defaults = getDefaultMonthRange()
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const report = useMemo(
    () => buildRecepcionMensualReport(rows, fechaDesde, fechaHasta, largoNominal),
    [rows, fechaDesde, fechaHasta, largoNominal]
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
      (await import('@/lib/recepcion-mensual-export')).exportRecepcionMensualExcel(rows, fechaDesde, fechaHasta, largoNominal)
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
      await (await import('@/lib/recepcion-mensual-export-pdf')).exportRecepcionMensualPdf(rows, fechaDesde, fechaHasta, largoNominal)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recepción mensual por proveedor"
        description="Resumen agregado por proveedor y predio. La media se calcula como Mts³ JAS ÷ cantidad de trozos."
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
        <p className="pb-2 text-sm text-muted-foreground">
          {formatRecepcionMensualDateRange(fechaDesde, fechaHasta)}
        </p>
      </FilterBar>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead>Predio</TableHead>
              <TableHead>RUT</TableHead>
              <TableHead className="text-right">Cantidad</TableHead>
              <TableHead className="text-right">Mts³ JAS</TableHead>
              <TableHead className="text-right">Media</TableHead>
              <TableHead className="text-right">Diám. medio</TableHead>
              <TableHead>Tipo madera</TableHead>
              <TableHead>Largo trozo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableEmptyRow colSpan={9}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              <>
                {report.filas.map((f) => (
                  <TableRow key={`${f.proveedor}-${f.predio}-${f.rut}`}>
                    <TableCell className="font-medium">{f.proveedor}</TableCell>
                    <TableCell>{f.predio}</TableCell>
                    <TableCell className="font-mono text-sm">{f.rut}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtEntero(f.cantidad)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtM3Jas(f.mts3Jas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtNumero(f.media, 3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{f.diametroModa}</TableCell>
                    <TableCell>{f.tipoMadera}</TableCell>
                    <TableCell>{f.largoTrozo}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell colSpan={3}>Total mensual</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtEntero(report.totales.cantidad)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtM3Jas(report.totales.mts3Jas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtNumero(report.totales.media, 3)}
                  </TableCell>
                  <TableCell colSpan={3} />
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  )
}
