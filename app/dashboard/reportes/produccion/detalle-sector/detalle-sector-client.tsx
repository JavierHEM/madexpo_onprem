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
  buildProduccionSectorDetalleReport,
  formatProduccionSectorDateRange,
  formatProduccionSectorPeriodo,
  labelSectorFiltro,
  MAQUINA_SECTORES,
} from '@/lib/produccion-sector-detalle-report'
import type { MaquinaSector } from '@/lib/maquina-sectores'
import type { ProduccionSectorReportRow } from '@/lib/server/produccion-sector-report-data'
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

const TODOS_SECTORES = 'all'

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

function isMaquinaSector(value: string): value is MaquinaSector {
  return (MAQUINA_SECTORES as readonly string[]).includes(value)
}

export function DetalleSectorReportClient({ rows }: { rows: ProduccionSectorReportRow[] }) {
  const defaults = getDefaultMonthRange()
  const [sectorId, setSectorId] = useState(TODOS_SECTORES)
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)

  const sectorFiltro = sectorId === TODOS_SECTORES ? null : isMaquinaSector(sectorId) ? sectorId : null

  const report = useMemo(
    () => buildProduccionSectorDetalleReport(rows, fechaDesde, fechaHasta, sectorFiltro),
    [rows, fechaDesde, fechaHasta, sectorFiltro]
  )

  const showSectorColumn = !report.sectorFiltro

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
      (await import('@/lib/produccion-sector-detalle-export')).exportProduccionSectorDetalleExcel(rows, fechaDesde, fechaHasta, sectorFiltro)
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
      await (await import('@/lib/produccion-sector-detalle-export-pdf')).exportProduccionSectorDetallePdf(rows, fechaDesde, fechaHasta, sectorFiltro)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detalle de producción por sector"
        description="Registros de producción de aserradero, re-aserrío, cámara de secado y remanufacturas por sector operativo."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} onPdf={exportPdf} disabled={report.filas.length === 0} />}
      />

      <FilterBar>
        <FilterField label="Sector" htmlFor="sector-reporte">
          <Select value={sectorId} onValueChange={setSectorId}>
            <SelectTrigger id="sector-reporte" className="w-full sm:w-64">
              <SelectValue placeholder="Todos los sectores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS_SECTORES}>Todos los sectores</SelectItem>
              {MAQUINA_SECTORES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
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
          {formatProduccionSectorPeriodo(report.fechaDesde, report.fechaHasta, report.sectorFiltro)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatProduccionSectorDateRange(fechaDesde, fechaHasta)} · Sector:{' '}
          {labelSectorFiltro(report.sectorFiltro)} · {fmtEntero(report.totales.registros)} registros
        </p>
      </section>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              {showSectorColumn ? <TableHead>Sector</TableHead> : null}
              <TableHead>Fecha</TableHead>
              <TableHead>Turno</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Medida</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="text-right">m³</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead>QR</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableEmptyRow colSpan={showSectorColumn ? 11 : 10}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              <>
                {report.filas.map((f, i) => (
                  <TableRow key={`${f.sector}-${f.fecha}-${f.maquina}-${i}`}>
                    {showSectorColumn ? (
                      <TableCell className="font-medium">{f.sector}</TableCell>
                    ) : null}
                    <TableCell>{fmtFecha(f.fecha)}</TableCell>
                    <TableCell>{f.turno ?? '—'}</TableCell>
                    <TableCell>{f.maquina ?? '—'}</TableCell>
                    <TableCell className="max-w-[140px] truncate">{f.producto ?? '—'}</TableCell>
                    <TableCell>{f.medida ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtEntero(f.piezas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {fmtM3(f.mts3)}
                    </TableCell>
                    <TableCell className="max-w-[100px] truncate text-xs">
                      {f.referencia ?? '—'}
                    </TableCell>
                    <TableCell className="max-w-[90px] truncate font-mono text-xs">
                      {f.codigoQr ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs">{f.estado ?? '—'}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell colSpan={showSectorColumn ? 6 : 5}>Totales</TableCell>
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
