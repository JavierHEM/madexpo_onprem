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
  buildAserrioResumenMaquinaReport,
  formatAserrioReportDateRange,
  formatAserrioReportPeriodo,
  labelMaquinaFiltro,
} from '@/lib/aserrio-produccion-resumen-report'
import type {
  AserrioProduccionReportRow,
  MaquinaReportOption,
} from '@/lib/server/aserrio-report-data'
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
import { fmtEntero, fmtM3 } from '@/lib/formato'

const TODAS_MAQUINAS = 'all'

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

export function ResumenMaquinaReportClient({
  rows,
  maquinas,
}: {
  rows: AserrioProduccionReportRow[]
  maquinas: MaquinaReportOption[]
}) {
  const defaults = getDefaultMonthRange()
  const [maquinaId, setMaquinaId] = useState(TODAS_MAQUINAS)
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const maquinaFiltroId = maquinaId === TODAS_MAQUINAS ? null : maquinaId
  const maquinaSeleccionada = useMemo(
    () => maquinas.find((m) => m.id === maquinaFiltroId) ?? null,
    [maquinas, maquinaFiltroId]
  )

  const report = useMemo(
    () =>
      buildAserrioResumenMaquinaReport(
        rows,
        fechaDesde,
        fechaHasta,
        maquinaFiltroId,
        maquinaSeleccionada?.nombre
      ),
    [rows, fechaDesde, fechaHasta, maquinaFiltroId, maquinaSeleccionada?.nombre]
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
      (await import('@/lib/aserrio-produccion-resumen-export')).exportAserrioResumenMaquinaExcel(
        rows,
        fechaDesde,
        fechaHasta,
        maquinaFiltroId,
        maquinaSeleccionada?.nombre
      )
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
      await (await import('@/lib/aserrio-produccion-resumen-export-pdf')).exportAserrioResumenMaquinaPdf(
        rows,
        fechaDesde,
        fechaHasta,
        maquinaFiltroId,
        maquinaSeleccionada?.nombre
      )
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumen de producción por máquina"
        description="Totales de producción en aserradero agrupados por equipo: registros, piezas, m³ y paquetes."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} onPdf={exportPdf} disabled={report.filas.length === 0} />}
      />

      <FilterBar>
        <FilterField label="Máquina" htmlFor="maquina-reporte">
          <Select value={maquinaId} onValueChange={setMaquinaId}>
            <SelectTrigger id="maquina-reporte" className="w-full sm:w-64">
              <SelectValue placeholder="Todas las máquinas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS_MAQUINAS}>Todas las máquinas</SelectItem>
              {maquinas.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.nombre}
                  {m.codigo ? ` (${m.codigo})` : ''}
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

      <section className="rounded-lg border bg-card p-4">
        <p className="text-sm font-medium text-foreground">
          {formatAserrioReportPeriodo(report.fechaDesde, report.fechaHasta)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatAserrioReportDateRange(fechaDesde, fechaHasta)} · Máquina:{' '}
          {labelMaquinaFiltro(report.maquinaFiltro)}
        </p>
      </section>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Máquina</TableHead>
              <TableHead>Código</TableHead>
              <TableHead className="text-right">Registros</TableHead>
              <TableHead className="text-right">Total piezas</TableHead>
              <TableHead className="text-right">Total m³</TableHead>
              <TableHead className="text-right">Paquetes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableEmptyRow colSpan={6}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              <>
                {report.filas.map((f) => (
                  <TableRow key={`${f.maquina}-${f.codigo}`}>
                    <TableCell className="font-medium">{f.maquina}</TableCell>
                    <TableCell>{f.codigo}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(f.registros)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtEntero(f.totalPiezas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtM3(f.totalMts3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(f.paquetes)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell colSpan={2}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(report.totales.registros)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtEntero(report.totales.totalPiezas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtM3(report.totales.totalMts3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(report.totales.paquetes)}</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  )
}
