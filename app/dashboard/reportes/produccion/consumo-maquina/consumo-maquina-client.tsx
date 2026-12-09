'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Download, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getConsumoMaquinaData } from '@/lib/actions/consumo-maquina'
import {
  buildConsumoMaquinaReport,
  etiquetaCentroCosto,
  formatRendimiento,
  PROCESOS_CONSUMO,
  SIN_CENTRO_COSTO,
  type MovimientoMaquinaRow,
  type ProcesoConsumo,
} from '@/lib/consumo-maquina-report'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'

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
      <div className="overflow-x-auto rounded-lg border bg-card">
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
              <TableRow>
                <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                  Sin registros con los filtros seleccionados.
                </TableCell>
              </TableRow>
            ) : (
              visibles.map((f, i) => (
                <TableRow key={`${f.fecha}-${f.maquina}-${f.referencia}-${i}`}>
                  <TableCell className="whitespace-nowrap">{formatDateCL(f.fecha)}</TableCell>
                  <TableCell>{f.turno ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap">{f.proceso}</TableCell>
                  <TableCell className="whitespace-nowrap">{f.maquina}</TableCell>
                  <TableCell className="min-w-[200px]">
                    {f.producto}
                    <span className="block text-xs text-muted-foreground">{f.origen}</span>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{f.codigoSoftland ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{etiquetaCentroCosto(f)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumberChile(f.piezas)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumberChile(f.m3, 3)}</TableCell>
                  <TableCell className="max-w-[160px] truncate font-mono text-xs">{f.referencia ?? '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {filas.length > MAX_FILAS_PANTALLA ? (
        <p className="text-xs text-muted-foreground">
          Se muestran {MAX_FILAS_PANTALLA} de {formatNumberChile(filas.length)} registros. El Excel incluye todos.
        </p>
      ) : null}
    </div>
  )
}

export function ConsumoMaquinaReportClient() {
  const [fechaDesde, setFechaDesde] = useState(inicioMes())
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [proceso, setProceso] = useState(TODOS)
  const [maquinaId, setMaquinaId] = useState(TODOS)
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

  const maquinas = useMemo(() => {
    const map = new Map<string, { id: string; nombre: string; proceso: ProcesoConsumo }>()
    for (const r of rows) {
      if (!r.maquinaId) continue
      if (proceso && r.proceso !== proceso) continue
      map.set(r.maquinaId, { id: r.maquinaId, nombre: r.maquina, proceso: r.proceso })
    }
    return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es-CL'))
  }, [rows, proceso])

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
        maquinaId: maquinaId || null,
        centroCosto: centroCosto || null,
      }),
    [rows, fechaDesde, fechaHasta, proceso, maquinaId, centroCosto]
  )

  const filtrosTexto = [
    `Proceso: ${proceso || 'todos'}`,
    `Máquina: ${maquinas.find((m) => m.id === maquinaId)?.nombre ?? 'todas'}`,
    `Centro de costo: ${centros.find((c) => c.value === centroCosto)?.label ?? 'todos'}`,
  ].join(' · ')

  async function exportar() {
    if (report.consumos.length + report.producciones.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      ;(await import('@/lib/consumo-maquina-export')).exportConsumoMaquinaExcel(report, filtrosTexto)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  async function exportarPdf() {
    if (report.consumos.length + report.producciones.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      await (await import('@/lib/consumo-maquina-export-pdf')).exportConsumoMaquinaPdf(report, filtrosTexto)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  const t = report.totales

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
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Consumo y rendimiento por máquina</h1>
          <p className="mt-1 text-muted-foreground">
            Lo que consume y produce cada máquina por fecha, producto y centro de costo. Rendimiento = m³
            producidos / m³ consumidos.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="cm-desde">Fecha inicial</Label>
            <Input id="cm-desde" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cm-hasta">Fecha final</Label>
            <Input
              id="cm-hasta"
              type="date"
              value={fechaHasta}
              min={fechaDesde || undefined}
              onChange={(e) => setFechaHasta(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cm-proceso">Proceso</Label>
            <select
              id="cm-proceso"
              className={selectClass}
              value={proceso}
              onChange={(e) => {
                setProceso(e.target.value)
                setMaquinaId(TODOS)
              }}
            >
              <option value={TODOS}>Todos</option>
              {PROCESOS_CONSUMO.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="cm-maquina">Máquina</Label>
            <select id="cm-maquina" className={selectClass} value={maquinaId} onChange={(e) => setMaquinaId(e.target.value)}>
              <option value={TODOS}>Todas</option>
              {maquinas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="cm-cc">Centro de costo</Label>
            <select id="cm-cc" className={selectClass} value={centroCosto} onChange={(e) => setCentroCosto(e.target.value)}>
              <option value={TODOS}>Todos</option>
              {centros.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
          <Button type="button" variant="outline" onClick={exportar} disabled={loading}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button type="button" onClick={exportarPdf} disabled={loading}>
            <FileText className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ['m³ consumidos', formatNumberChile(t.m3Consumo, 3), `${formatNumberChile(t.registrosConsumo)} registros`],
          ['m³ producidos', formatNumberChile(t.m3Produccion, 3), `${formatNumberChile(t.registrosProduccion)} registros`],
          proceso
            ? ['Rendimiento', formatRendimiento(t.rendimiento), `${proceso}: producido / consumido`]
            : ['Rendimiento', '—', 'Elija un proceso: las etapas en cadena no se suman entre sí'],
        ].map(([label, valor, sub]) => (
          <div key={label} className="rounded-lg border bg-card p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{valor}</p>
            <p className="text-xs text-muted-foreground">{sub}</p>
          </div>
        ))}
      </section>

      <Tabs defaultValue="resumen">
        <TabsList>
          <TabsTrigger value="resumen">Resumen por máquina</TabsTrigger>
          <TabsTrigger value="consumo">Consumo ({report.consumos.length})</TabsTrigger>
          <TabsTrigger value="produccion">Producción ({report.producciones.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="resumen">
          <div className="overflow-x-auto rounded-lg border bg-card">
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
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                      Sin movimientos en el período.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {report.porMaquina.map((m) => (
                      <TableRow key={`${m.proceso}-${m.maquina}`}>
                        <TableCell>{m.proceso}</TableCell>
                        <TableCell>{m.maquina}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumberChile(m.piezasConsumo)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumberChile(m.m3Consumo, 3)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumberChile(m.piezasProduccion)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumberChile(m.m3Produccion, 3)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatRendimiento(m.rendimiento)}</TableCell>
                      </TableRow>
                    ))}
                    {report.porProceso.map((p) => (
                      <TableRow key={`proc-${p.proceso}`} className="bg-muted/30 font-medium">
                        <TableCell colSpan={3}>Total {p.proceso}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumberChile(p.m3Consumo, 3)}</TableCell>
                        <TableCell />
                        <TableCell className="text-right tabular-nums">{formatNumberChile(p.m3Produccion, 3)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatRendimiento(p.rendimiento)}</TableCell>
                      </TableRow>
                    ))}
                  </>
                )}
              </TableBody>
            </Table>
          </div>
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
