'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
import { getConsumoMaquinaData } from '@/lib/actions/consumo-maquina'
import { PROCESOS_CONSUMO, type MovimientoMaquinaRow, type ProcesoConsumo } from '@/lib/consumo-maquina-report'
import {
  buildResumenProduccionReport,
  describirFiltrosResumenProduccion,
  esM3Jas,
  periodoResumenProduccion,
  opcionesMaquinaPorProceso,
  type ResumenProduccionFiltros,
} from '@/lib/produccion-maquina-resumen-report'
import type { MaquinaConSectorReport } from '@/lib/server/aserrio-report-data'
import { getLocalDateISO } from '@/lib/date'
import { fmtCantidad, fmtEntero, fmtM3, fmtM3Jas } from '@/lib/formato'

const TODOS = 'todos'

const GRAFICO_MAQUINA: SerieGrafico<MovimientoMaquinaRow> = {
  title: 'Piezas producidas por máquina',
  description: 'Suma de piezas en el período',
  clave: (r) => r.maquina,
  valor: (r) => r.piezas,
}

const GRAFICO_PROCESO: SerieGrafico<MovimientoMaquinaRow> = {
  title: 'Piezas por proceso',
  clave: (r) => r.proceso,
  valor: (r) => r.piezas,
}

function inicioMes() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}

export function ResumenMaquinaReportClient({ maquinas }: { maquinas: MaquinaConSectorReport[] }) {
  const [fechaDesde, setFechaDesde] = useState(inicioMes())
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [proceso, setProceso] = useState(TODOS)
  const [maquinaIds, setMaquinaIds] = useState<string[]>([])
  const [rows, setRows] = useState<MovimientoMaquinaRow[]>([])
  const [loading, setLoading] = useState(false)

  // Cada consulta lleva un número: si el usuario cambió la fecha mientras tanto, la respuesta vieja se descarta.
  const consultaActual = useRef(0)

  const cargar = useCallback(async (desde: string, hasta: string) => {
    if (!desde || !hasta) return
    const id = ++consultaActual.current
    if (desde > hasta) {
      toast.error('La fecha inicial no puede ser posterior a la fecha final.', { id: 'resumen-maquina-fechas' })
      return
    }
    setLoading(true)
    try {
      const res = await getConsumoMaquinaData({ fechaDesde: desde, fechaHasta: hasta })
      if (id !== consultaActual.current) return
      if ('error' in res) {
        toast.error(res.error, { id: 'resumen-maquina-fechas' })
        setRows([])
        return
      }
      setRows(res.data.filter((r) => r.tipo === 'Producción'))
    } finally {
      if (id === consultaActual.current) setLoading(false)
    }
  }, [])

  // Espera a que el usuario termine de escribir la fecha (mientras teclea el año pasa por 0002, 0020…).
  useEffect(() => {
    const t = window.setTimeout(() => void cargar(fechaDesde, fechaHasta), 600)
    return () => window.clearTimeout(t)
  }, [cargar, fechaDesde, fechaHasta])

  const procesoFiltro = proceso === TODOS ? null : (proceso as ProcesoConsumo)

  const opcionesPara = useCallback(
    (filtro: ProcesoConsumo | null): MultiSelectOption[] => opcionesMaquinaPorProceso(maquinas, rows, filtro),
    [maquinas, rows]
  )

  const opcionesMaquina = useMemo(() => opcionesPara(procesoFiltro), [opcionesPara, procesoFiltro])

  function cambiarProceso(value: string) {
    setProceso(value)
    if (value !== TODOS) {
      // Las máquinas elegidas que no son de este proceso se quitan de la selección.
      const validas = new Set(opcionesPara(value as ProcesoConsumo).map((o) => o.value))
      setMaquinaIds((ids) => ids.filter((id) => validas.has(id)))
    }
  }

  const filtros: ResumenProduccionFiltros = { fechaDesde, fechaHasta, proceso: procesoFiltro, maquinaIds }

  const report = useMemo(
    () => buildResumenProduccionReport(rows, { fechaDesde, fechaHasta, proceso: procesoFiltro, maquinaIds }),
    [rows, fechaDesde, fechaHasta, procesoFiltro, maquinaIds]
  )

  const filtrosTexto = describirFiltrosResumenProduccion(
    procesoFiltro,
    maquinaIds.map((id) => opcionesMaquina.find((o) => o.value === id)?.label ?? id)
  )

  async function exportExcel() {
    if (report.filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    ;(await import('@/lib/produccion-maquina-resumen-export')).exportResumenProduccionExcel(report, filtros, filtrosTexto)
  }

  async function exportPdf() {
    if (report.filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    await (await import('@/lib/produccion-maquina-resumen-export-pdf')).exportResumenProduccionPdf(
      report,
      filtros,
      filtrosTexto
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumen de producción por máquina"
        description="Totales de producción por equipo en todas las áreas: registros, piezas, m³ y paquetes. Filtre por proceso y por una, varias o todas las máquinas."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} onPdf={exportPdf} disabled={loading || report.filas.length === 0} />}
      />

      <FilterBar
        actions={loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Cargando" /> : null}
      >
        <FilterField label="Proceso" htmlFor="rm-proceso">
          <Select value={proceso} onValueChange={cambiarProceso}>
            <SelectTrigger id="rm-proceso" className="w-full sm:w-52">
              <SelectValue placeholder="Todos los procesos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos los procesos</SelectItem>
              {PROCESOS_CONSUMO.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Máquinas" htmlFor="rm-maquinas">
          <MultiSelect
            id="rm-maquinas"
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
        <p className="text-sm font-medium text-foreground">{periodoResumenProduccion(fechaDesde, fechaHasta)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{filtrosTexto}</p>
      </section>

      <TableShell title="Producción por máquina" meta={<Chip tone="madera">{fmtCantidad(report.filas.length, 'máquina', 'máquinas')}</Chip>}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proceso</TableHead>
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
              <TableEmptyRow colSpan={7}>
                {loading ? 'Cargando…' : 'Sin producción con los filtros seleccionados.'}
              </TableEmptyRow>
            ) : (
              <>
                {report.filas.map((f) => (
                  <TableRow key={`${f.proceso}-${f.maquina}-${f.codigo}`}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{f.proceso}</TableCell>
                    <TableCell className="font-medium">{f.maquina}</TableCell>
                    <TableCell>{f.codigo}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(f.registros)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(f.piezas)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {esM3Jas(f.proceso) ? fmtM3Jas(f.m3) : fmtM3(f.m3)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(f.paquetes)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell colSpan={3}>Totales</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(report.totales.registros)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(report.totales.piezas)}</TableCell>
                  <TableCell
                    className="text-right tabular-nums"
                    title={
                      report.totales.m3 === null
                        ? 'No se suman m³ de procesos distintos: son etapas en cadena. Filtre un proceso para ver el total.'
                        : undefined
                    }
                  >
                    {report.totales.m3 === null
                      ? '—'
                      : report.filas[0] && esM3Jas(report.filas[0].proceso)
                        ? fmtM3Jas(report.totales.m3)
                        : fmtM3(report.totales.m3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(report.totales.paquetes)}</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </TableShell>

      {report.totales.m3 === null && report.filas.length > 0 ? (
        <p className="-mt-3 text-xs text-muted-foreground">
          El total de m³ no se suma entre procesos distintos porque son etapas en cadena (el trozo descortezado vuelve a
          contarse en aserradero). Filtre un proceso para ver su total.
        </p>
      ) : null}

      {report.movimientos.length > 0 ? (
        <ResumenGrafico
          rows={report.movimientos}
          principal={GRAFICO_MAQUINA}
          secundaria={procesoFiltro ? undefined : GRAFICO_PROCESO}
          formato={(n) => `${fmtEntero(n)} pzs`}
        />
      ) : null}
    </div>
  )
}
