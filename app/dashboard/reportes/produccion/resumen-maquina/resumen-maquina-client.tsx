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
import { formatNumberChile } from '@/lib/format'
import { ArrowLeft, Download, FileText } from 'lucide-react'
import { toast } from 'sonner'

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
      <header className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
          <Link href="/dashboard/reportes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a reportes
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Resumen de producción por máquina
          </h1>
          <p className="mt-1 text-muted-foreground">
            Totales de producción en aserradero agrupados por equipo: registros, piezas, m³ y paquetes.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-[220px] flex-col gap-1">
            <Label htmlFor="maquina-reporte">Máquina</Label>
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
          {formatAserrioReportDateRange(fechaDesde, fechaHasta)} · Máquina:{' '}
          {labelMaquinaFiltro(report.maquinaFiltro)}
        </p>
      </section>

      <div className="overflow-hidden rounded-lg border bg-card">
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
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  No hay producción para el período seleccionado.
                </TableCell>
              </TableRow>
            ) : (
              <>
                {report.filas.map((f) => (
                  <TableRow key={`${f.maquina}-${f.codigo}`}>
                    <TableCell className="font-medium">{f.maquina}</TableCell>
                    <TableCell>{f.codigo}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.registros}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.totalPiezas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(f.totalMts3, 3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{f.paquetes}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 bg-muted/30 font-semibold">
                  <TableCell colSpan={2}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">{report.totales.registros}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.totalPiezas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(report.totales.totalMts3, 3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{report.totales.paquetes}</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
