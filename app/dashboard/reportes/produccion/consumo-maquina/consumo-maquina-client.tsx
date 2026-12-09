'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Factory, Gauge, Loader2, Percent } from 'lucide-react'
import { toast } from 'sonner'
import {
  ExportButtons,
  FilterBar,
  FilterField,
  KpiCard,
  KpiGrid,
  MultiSelect,
  PageHeader,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getConsumoMaquinaData } from '@/lib/actions/consumo-maquina'
import {
  buildConsumoMaquinaReport,
  etiquetaCentroCosto,
  PROCESOS_CONSUMO,
  SIN_CENTRO_COSTO,
  type MovimientoMaquinaRow,
  type ProcesoConsumo,
} from '@/lib/consumo-maquina-report'
import { getLocalDateISO } from '@/lib/date'
import { opcionesMaquinaPorProceso } from '@/lib/produccion-maquina-resumen-report'
import type { MaquinaConSectorReport } from '@/lib/server/aserrio-report-data'
import { fmtEntero, fmtFecha, fmtM3, fmtPct } from '@/lib/formato'

const TODOS = ''
/** Filas de detalle que se dibujan en pantalla; el Excel lleva todas. */
const MAX_FILAS_PANTALLA = 300

function inicioMes(): string {
  const hoy = getLocalDateISO()
  return `${hoy.slice(0, 8)}01`
}

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

function TablaDetalle({ filas }: { filas: MovimientoMaquinaRow[] }) {
  const visibles = filas.slice(0, MAX_FILAS_PANTALLA)
  return (
    <div className="space-y-2">
      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Turno</TableHead>
              <TableHead>Proceso</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Cód. Softland</TableHead>
              <TableHead>Centro de costo</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="text-right">m³</TableHead>
              <TableHead>Referencia</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.length === 0 ? (
              <TableEmptyRow colSpan={10}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              visibles.map((f, i) => (
                <TableRow key={`${f.fecha}-${f.maquina}-${f.referencia}-${i}`}>
                  <TableCell className="whitespace-nowrap">{fmtFecha(f.fecha)}</TableCell>
                  <TableCell>{f.turno ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap">{f.proceso}</TableCell>
                  <TableCell className="whitespace-nowrap">{f.maquina}</TableCell>
                  <TableCell className="min-w-[200px]">
                    {f.producto}
                    <span className="block text-xs text-muted-foreground">{f.origen}</span>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{f.codigoSoftland ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{etiquetaCentroCosto(f)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(f.piezas)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(f.m3)}</TableCell>
                  <TableCell className="max-w-[160px] truncate font-mono text-xs">{f.referencia ?? '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>
      {filas.length > MAX_FILAS_PANTALLA ? (
        <p className="text-xs text-muted-foreground">
          Se muestran {MAX_FILAS_PANTALLA} de {fmtEntero(filas.length)} registros. El Excel incluye todos.
        </p>
      ) : null}
    </div>
  )
}

export function ConsumoMaquinaReportClient({ maquinas: maestroMaquinas }: { maquinas: MaquinaConSectorReport[] }) {
  const [fechaDesde, setFechaDesde] = useState(inicioMes())
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [proceso, setProceso] = useState(TODOS)
  const [maquinaIds, setMaquinaIds] = useState<string[]>([])
  const [centroCosto, setCentroCosto] = useState(TODOS)
  const [rows, setRows] = useState<MovimientoMaquinaRow[]>([])
  const [loading, setLoading] = useState(false)

  // Cada consulta lleva un número: si el usuario cambió la fecha mientras tanto, la respuesta vieja se descarta.
  const consultaActual = useRef(0)

  const cargar = useCallback(async (desde: string, hasta: string) => {
    if (!desde || !hasta) return
    const id = ++consultaActual.current
    if (desde > hasta) {
      toast.error('La fecha inicial no puede ser posterior a la fecha final.', { id: 'consumo-maquina-fechas' })
      return
    }
    setLoading(true)
    try {
      const res = await getConsumoMaquinaData({ fechaDesde: desde, fechaHasta: hasta })
      if (id !== consultaActual.current) return
      if ('error' in res) {
        toast.error(res.error, { id: 'consumo-maquina-fechas' })
        setRows([])
        return
      }
      setRows(res.data)
    } finally {
      if (id === consultaActual.current) setLoading(false)
    }
  }, [])

  // Espera a que el usuario termine de escribir la fecha (mientras teclea el año pasa por 0002, 0020…).
  useEffect(() => {
    const t = window.setTimeout(() => void cargar(fechaDesde, fechaHasta), 600)
    return () => window.clearTimeout(t)
  }, [cargar, fechaDesde, fechaHasta])

  const maquinas = useMemo(
    () => opcionesMaquinaPorProceso(maestroMaquinas, rows, (proceso || null) as ProcesoConsumo | null),
    [maestroMaquinas, rows, proceso]
  )

  const centros = useMemo(() => {
    const map = new Map<string, string>()
    let hayVacio = false
    for (const r of rows) {
      if (r.centroCostoCodigo) map.set(r.centroCostoCodigo, etiquetaCentroCosto(r))
      else hayVacio = true
    }
    const lista = Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es-CL'))
    if (hayVacio) lista.push({ value: SIN_CENTRO_COSTO, label: SIN_CENTRO_COSTO })
    return lista
  }, [rows])

  const report = useMemo(
    () =>
      buildConsumoMaquinaReport(rows, {
        fechaDesde,
        fechaHasta,
        proceso: (proceso || null) as ProcesoConsumo | null,
        maquinaIds,
        centroCosto: centroCosto || null,
      }),
    [rows, fechaDesde, fechaHasta, proceso, maquinaIds, centroCosto]
  )

  const filtrosTexto = [
    `Proceso: ${proceso || 'todos'}`,
    `Máquinas: ${maquinaIds.length === 0 ? 'todas' : maquinaIds.map((id) => maquinas.find((m) => m.value === id)?.label ?? id).join(', ')}`,
    `Centro de costo: ${centros.find((c) => c.value === centroCosto)?.label ?? 'todos'}`,
  ].join(' · ')

  async function exportar() {
    if (report.consumos.length + report.producciones.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    ;(await import('@/lib/consumo-maquina-export')).exportConsumoMaquinaExcel(report, filtrosTexto)
  }

  async function exportarPdf() {
    if (report.consumos.length + report.producciones.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    await (await import('@/lib/consumo-maquina-export-pdf')).exportConsumoMaquinaPdf(report, filtrosTexto)
  }

  const t = report.totales

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consumo y rendimiento por máquina"
        description="Lo que consume y produce cada máquina por fecha, producto y centro de costo. Rendimiento = m³ producidos / m³ consumidos."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportar} onPdf={exportarPdf} disabled={loading} />}
      />

      <FilterBar actions={loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Cargando" /> : null}>
        <FilterField label="Fecha inicial" htmlFor="cm-desde">
          <Input id="cm-desde" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="cm-hasta">
          <Input
            id="cm-hasta"
            type="date"
            value={fechaHasta}
            min={fechaDesde || undefined}
            onChange={(e) => setFechaHasta(e.target.value)}
          />
        </FilterField>
        <FilterField label="Proceso" htmlFor="cm-proceso">
          <select
            id="cm-proceso"
            className={selectClass}
            value={proceso}
            onChange={(e) => {
              const nuevo = e.target.value
              setProceso(nuevo)
              // Las máquinas elegidas que no son del nuevo proceso se quitan de la selección.
              if (nuevo) {
                const validas = new Set(
                  opcionesMaquinaPorProceso(maestroMaquinas, rows, nuevo as ProcesoConsumo).map((o) => o.value)
                )
                setMaquinaIds((ids) => ids.filter((id) => validas.has(id)))
              }
            }}
          >
            <option value={TODOS}>Todos</option>
            {PROCESOS_CONSUMO.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Máquinas" htmlFor="cm-maquinas">
          <MultiSelect
            id="cm-maquinas"
            options={maquinas}
            selected={maquinaIds}
            onChange={setMaquinaIds}
            todasLabel="Todas las máquinas"
            plural="máquinas"
          />
        </FilterField>
        <FilterField label="Centro de costo" htmlFor="cm-cc">
          <select id="cm-cc" className={selectClass} value={centroCosto} onChange={(e) => setCentroCosto(e.target.value)}>
            <option value={TODOS}>Todos</option>
            {centros.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </FilterField>
      </FilterBar>

      <KpiGrid cols={3}>
        <KpiCard label="m³ consumidos" value={fmtM3(t.m3Consumo)} hint={`${fmtEntero(t.registrosConsumo)} registros`} icon={Gauge} />
        <KpiCard label="m³ producidos" value={fmtM3(t.m3Produccion)} hint={`${fmtEntero(t.registrosProduccion)} registros`} icon={Factory} />
        <KpiCard
          label="Rendimiento"
          value={proceso ? fmtPct(t.rendimiento) : '—'}
          hint={proceso ? `${proceso}: producido / consumido` : 'Elija un proceso: las etapas en cadena no se suman entre sí'}
          icon={Percent}
          tone={proceso ? 'primary' : 'default'}
        />
      </KpiGrid>

      <Tabs defaultValue="resumen">
        <TabsList>
          <TabsTrigger value="resumen">Resumen por máquina</TabsTrigger>
          <TabsTrigger value="consumo">Consumo ({report.consumos.length})</TabsTrigger>
          <TabsTrigger value="produccion">Producción ({report.producciones.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="resumen">
          <TableShell>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Proceso</TableHead>
                  <TableHead>Máquina</TableHead>
                  <TableHead className="text-right">Piezas consumidas</TableHead>
                  <TableHead className="text-right">m³ consumidos</TableHead>
                  <TableHead className="text-right">Piezas producidas</TableHead>
                  <TableHead className="text-right">m³ producidos</TableHead>
                  <TableHead className="text-right">Rendimiento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.porMaquina.length === 0 ? (
                  <TableEmptyRow colSpan={7}>Sin registros en el período seleccionado.</TableEmptyRow>
                ) : (
                  <>
                    {report.porMaquina.map((m) => (
                      <TableRow key={`${m.proceso}-${m.maquina}`}>
                        <TableCell>{m.proceso}</TableCell>
                        <TableCell>{m.maquina}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtEntero(m.piezasConsumo)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtM3(m.m3Consumo)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtEntero(m.piezasProduccion)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtM3(m.m3Produccion)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtPct(m.rendimiento)}</TableCell>
                      </TableRow>
                    ))}
                    {report.porProceso.map((p) => (
                      <TableRow key={`proc-${p.proceso}`} className="bg-muted/30 font-medium">
                        <TableCell colSpan={3}>Total {p.proceso}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtM3(p.m3Consumo)}</TableCell>
                        <TableCell />
                        <TableCell className="text-right tabular-nums">{fmtM3(p.m3Produccion)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtPct(p.rendimiento)}</TableCell>
                      </TableRow>
                    ))}
                  </>
                )}
              </TableBody>
            </Table>
          </TableShell>
          {report.porMaquina.some((m) => m.proceso === 'Aserradero') && (
            <p className="mt-2 text-xs text-muted-foreground">
              En aserradero el consumo de trozos se registra en la máquina &quot;Aserradero&quot; y la producción en las
              mesas y stackers; por eso el rendimiento del proceso se lee en la fila &quot;Total Aserradero&quot;.
            </p>
          )}
        </TabsContent>
        <TabsContent value="consumo">
          <TablaDetalle filas={report.consumos} />
        </TabsContent>
        <TabsContent value="produccion">
          <TablaDetalle filas={report.producciones} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
