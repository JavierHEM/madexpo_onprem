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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  buildTiemposMuertosReport,
  SIN_MAQUINA,
  describirFiltrosTiemposMuertos,
  formatTiempoMuertoInicio,
  formatTiemposMuertosDateRange,
  formatTiemposMuertosPeriodo,
  type TiempoMuertoDetalleRow,
  type TiemposMuertosFiltros,
} from '@/lib/tiempos-muertos-report'
import type { MaquinaConSectorReport, TiempoMuertoReportRow } from '@/lib/server/aserrio-report-data'
import { MAQUINA_SECTORES } from '@/lib/maquina-sectores'
import { getLocalDateISO } from '@/lib/date'
import { toast } from 'sonner'
import {
  Chip,
  ExportButtons,
  FilterBar,
  FilterField,
  MultiSelect,
  PageHeader,
  ResumenGrafico,
  TableEmptyRow,
  TableShell,
  type MultiSelectOption,
  type SerieGrafico,
} from '@/components/app'
import { fmtCantidad, fmtEntero, fmtM3, fmtNumero } from '@/lib/formato'

const TODOS = 'todos'

const GRAFICO_MAQUINA: SerieGrafico<TiempoMuertoDetalleRow> = {
  title: 'Horas detenidas por máquina',
  description: 'Suma de la duración de las paradas en el período',
  clave: (r) => r.maquina,
  valor: (r) => r.duracionHoras,
}

const GRAFICO_MOTIVO: SerieGrafico<TiempoMuertoDetalleRow> = {
  title: 'Horas por motivo',
  description: 'Principales causas de detención',
  clave: (r) => (r.motivo === '—' ? 'Sin motivo' : r.motivo),
  valor: (r) => r.duracionHoras,
}

const fmtHoras = (n: number) => `${fmtNumero(n, 1)} h`

/** Orden de sectores: el de maestros, y al final los que no calzan con el catálogo. */
function ordenSector(s: string): number {
  const i = (MAQUINA_SECTORES as readonly string[]).indexOf(s)
  return i === -1 ? MAQUINA_SECTORES.length : i
}

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return { desde: `${y}-${m}-01`, hasta: getLocalDateISO() }
}

export function TiemposMuertosReportClient({
  rows,
  maquinas,
}: {
  rows: TiempoMuertoReportRow[]
  maquinas: MaquinaConSectorReport[]
}) {
  const defaults = getDefaultMonthRange()
  const [fechaDesde, setFechaDesde] = useState(defaults.desde)
  const [fechaHasta, setFechaHasta] = useState(defaults.hasta)
  const [sector, setSector] = useState(TODOS)
  const [maquinaIds, setMaquinaIds] = useState<string[]>([])

  // Todas las máquinas de maestros, más las de paradas antiguas cuya máquina cambió de sector.
  const todasLasMaquinas = useMemo(() => {
    const mapa = new Map<string, { id: string; nombre: string; sector: string }>()
    for (const m of maquinas) mapa.set(m.id, m)
    for (const r of rows) {
      if (r.maquinaId && !mapa.has(r.maquinaId)) mapa.set(r.maquinaId, { id: r.maquinaId, nombre: r.maquinaNombre ?? '—', sector: r.sector })
    }
    return Array.from(mapa.values())
  }, [maquinas, rows])

  const sectores = useMemo(
    () =>
      Array.from(new Set([...todasLasMaquinas.map((m) => m.sector), ...rows.map((r) => r.sector)]))
        .filter((s) => s !== SIN_MAQUINA)
        .sort(
        (a, b) => ordenSector(a) - ordenSector(b) || a.localeCompare(b, 'es-CL')
      ),
    [todasLasMaquinas, rows]
  )

  const opcionesMaquina = useMemo<MultiSelectOption[]>(
    () =>
      todasLasMaquinas
        .filter((m) => sector === TODOS || m.sector === sector)
        .map((m) => ({ value: m.id, label: m.nombre, grupo: m.sector }))
        .sort(
          (a, b) =>
            ordenSector(a.grupo) - ordenSector(b.grupo) ||
            a.grupo.localeCompare(b.grupo, 'es-CL') ||
            a.label.localeCompare(b.label, 'es-CL')
        ),
    [todasLasMaquinas, sector]
  )

  function cambiarSector(value: string) {
    setSector(value)
    // Las máquinas elegidas que no son del nuevo sector se quitan de la selección.
    if (value !== TODOS) {
      const delSector = new Set(todasLasMaquinas.filter((m) => m.sector === value).map((m) => m.id))
      setMaquinaIds((ids) => ids.filter((id) => delSector.has(id)))
    }
  }

  const filtros: TiemposMuertosFiltros = {
    fechaDesde,
    fechaHasta,
    sector: sector === TODOS ? null : sector,
    maquinaIds,
  }

  const report = useMemo(
    () =>
      buildTiemposMuertosReport(rows, {
        fechaDesde,
        fechaHasta,
        sector: sector === TODOS ? null : sector,
        maquinaIds,
      }),
    [rows, fechaDesde, fechaHasta, sector, maquinaIds]
  )

  const filtrosTexto = describirFiltrosTiemposMuertos(
    filtros.sector,
    maquinaIds.map((id) => opcionesMaquina.find((o) => o.value === id)?.label ?? id)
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
      (await import('@/lib/tiempos-muertos-export')).exportTiemposMuertosExcel(rows, filtros, filtrosTexto)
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
      await (await import('@/lib/tiempos-muertos-export-pdf')).exportTiemposMuertosPdf(rows, filtros, filtrosTexto)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tiempos muertos"
        description="Paradas de equipos de todas las áreas: duración, m³ perdidos y motivo. Filtre por sector y por una, varias o todas las máquinas."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} onPdf={exportPdf} disabled={report.filas.length === 0} />}
      />

      <FilterBar>
        <FilterField label="Sector" htmlFor="tm-sector">
          <Select value={sector} onValueChange={cambiarSector}>
            <SelectTrigger id="tm-sector" className="w-full sm:w-52">
              <SelectValue placeholder="Todos los sectores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos los sectores</SelectItem>
              {sectores.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Máquinas" htmlFor="tm-maquinas">
          <MultiSelect
            id="tm-maquinas"
            options={opcionesMaquina}
            selected={maquinaIds}
            onChange={setMaquinaIds}
            todasLabel="Todas las máquinas"
            plural="máquinas"
          />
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
          {formatTiemposMuertosPeriodo(report.fechaDesde, report.fechaHasta)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatTiemposMuertosDateRange(fechaDesde, fechaHasta)} · {filtrosTexto}
        </p>
      </section>

      {report.resumenMaquinas.length > 0 ? (
        <TableShell title="Resumen por máquina" meta={<Chip tone="madera">{fmtCantidad(report.resumenMaquinas.length, 'máquina', 'máquinas')}</Chip>}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sector</TableHead>
                <TableHead>Máquina</TableHead>
                <TableHead className="text-right">Paradas</TableHead>
                <TableHead className="text-right">Duración (h)</TableHead>
                <TableHead className="text-right">m³ perdidos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.resumenMaquinas.map((r) => (
                <TableRow key={`${r.sector}-${r.maquina}`}>
                  <TableCell className="text-muted-foreground">{r.sector}</TableCell>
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

      <TableShell title="Detalle de paradas" meta={<Chip>{fmtCantidad(report.totales.paradas, 'parada', 'paradas')}</Chip>}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Inicio</TableHead>
              <TableHead>Fin</TableHead>
              <TableHead className="text-right">Duración (h)</TableHead>
              <TableHead>Sector</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead className="text-right">m³/h ref.</TableHead>
              <TableHead className="text-right">m³ perdidos</TableHead>
              <TableHead>Motivo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.filas.length === 0 ? (
              <TableEmptyRow colSpan={8}>Sin paradas con los filtros seleccionados.</TableEmptyRow>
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
                    <TableCell className="whitespace-nowrap text-muted-foreground">{f.sector}</TableCell>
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
                  <TableCell />
                  <TableCell className="text-right tabular-nums">
                    {fmtM3(report.totales.m3Perdidos)}
                  </TableCell>
                  <TableCell>{fmtCantidad(report.totales.paradas, 'parada', 'paradas')}</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableShell>

      {report.filas.length > 0 ? (
        <ResumenGrafico rows={report.filas} principal={GRAFICO_MAQUINA} secundaria={GRAFICO_MOTIVO} formato={fmtHoras} />
      ) : null}
    </div>
  )
}
