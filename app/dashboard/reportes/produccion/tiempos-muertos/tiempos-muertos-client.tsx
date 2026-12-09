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
  buildTiemposMuertosReport,
  formatTiempoMuertoInicio,
  formatTiemposMuertosDateRange,
  formatTiemposMuertosPeriodo,
} from '@/lib/tiempos-muertos-report'
import type { TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'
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
import { fmtEntero, fmtM3, fmtNumero } from '@/lib/formato'

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

export function TiemposMuertosReportClient({ rows }: { rows: TiempoMuertoReportRow[] }) {
  const defaults = getDefaultMonthRange()
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const report = useMemo(
    () => buildTiemposMuertosReport(rows, fechaDesde, fechaHasta),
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
      (await import('@/lib/tiempos-muertos-export')).exportTiemposMuertosExcel(rows, fechaDesde, fechaHasta)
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
      await (await import('@/lib/tiempos-muertos-export-pdf')).exportTiemposMuertosPdf(rows, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tiempos muertos — Aserradero"
        description="Paradas de equipos del sector aserradero: duración, m³ perdidos y motivo. Incluye resumen por máquina."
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
          {formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatTiemposMuertosDateRange(fechaDesde, fechaHasta)}
        </p>
      </section>

      {report.resumenMaquinas.length > 0 ? (
        <TableShell>
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Resumen por máquina</h2>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Máquina</TableHead>
                <TableHead className="text-right">Paradas</TableHead>
                <TableHead className="text-right">Duración (h)</TableHead>
                <TableHead className="text-right">m³ perdidos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.resumenMaquinas.map((r) => (
                <TableRow key={r.maquina}>
                  <TableCell className="font-medium">{r.maquina}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(r.paradas)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtNumero(r.duracionHoras, 2)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtM3(r.m3Perdidos)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      ) : null}

      <TableShell>
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Detalle de paradas</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Inicio</TableHead>
              <TableHead>Fin</TableHead>
              <TableHead className="text-right">Duración (h)</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead className="text-right">m²/h ref.</TableHead>
              <TableHead className="text-right">m³ perdidos</TableHead>
              <TableHead>Motivo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableEmptyRow colSpan={7}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              <>
                {report.filas.map((f, i) => (
                  <TableRow key={`${f.fechaInicio}-${f.maquina}-${i}`}>
                    <TableCell className="whitespace-nowrap text-sm">
                      {formatTiempoMuertoInicio(f.fechaInicio)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {f.fechaFin === '—' ? '—' : formatTiempoMuertoInicio(String(f.fechaFin))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtNumero(f.duracionHoras, 2)}
                    </TableCell>
                    <TableCell>{f.maquina}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtNumero(f.m2PorHora, 2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtM3(f.m3Perdidos)}
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate">{f.motivo}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell colSpan={2}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmtNumero(report.totales.duracionHoras, 2)}
                  </TableCell>
                  <TableCell />
                  <TableCell />
                  <TableCell className="text-right tabular-nums">
                    {fmtM3(report.totales.m3Perdidos)}
                  </TableCell>
                  <TableCell>{fmtEntero(report.totales.paradas)} paradas</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableShell>
    </div>
  )
}
