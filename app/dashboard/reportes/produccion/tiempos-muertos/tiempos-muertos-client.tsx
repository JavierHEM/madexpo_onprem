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
  buildTiemposMuertosReport,
  formatTiempoMuertoInicio,
  formatTiemposMuertosDateRange,
  formatTiemposMuertosPeriodo,
} from '@/lib/tiempos-muertos-report'
import type { TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'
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
      <header className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
          <Link href="/dashboard/reportes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a reportes
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Tiempos muertos — Aserradero
          </h1>
          <p className="mt-1 text-muted-foreground">
            Paradas de equipos del sector aserradero: duración, m³ perdidos y motivo. Incluye resumen
            por máquina.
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
          {formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatTiemposMuertosDateRange(fechaDesde, fechaHasta)}
        </p>
      </section>

      {report.resumenMaquinas.length > 0 ? (
        <div className="overflow-hidden rounded-lg border bg-card">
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
                  <TableCell className="text-right tabular-nums">{r.paradas}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(r.duracionHoras, 2)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(r.m3Perdidos, 3)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-lg border bg-card">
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
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No hay tiempos muertos para el período seleccionado.
                </TableCell>
              </TableRow>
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
                      {formatNumberChile(f.duracionHoras, 2)}
                    </TableCell>
                    <TableCell>{f.maquina}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.m2PorHora, 2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.m3Perdidos, 3)}
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate">{f.motivo}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 bg-muted/30 font-semibold">
                  <TableCell colSpan={2}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.duracionHoras, 2)}
                  </TableCell>
                  <TableCell />
                  <TableCell />
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.m3Perdidos, 3)}
                  </TableCell>
                  <TableCell>{report.totales.paradas} paradas</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
