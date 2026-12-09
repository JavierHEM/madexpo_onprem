'use client'

import { useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import {
  BarList,
  ChartPanel,
  Chip,
  ExportButtons,
  FilterBar,
  FilterField,
  PageHeader,
  RowActions,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RecepcionInformeDialog } from '@/components/recepcion/recepcion-informe-dialog'
import { getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3Jas, fmtPct } from '@/lib/formato'
import type { RecepcionRow } from '@/lib/recepcion-types'
import { useEliminarRecepcion } from './recepcion-delete-button'

function filterByDates(rows: RecepcionRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

function filterSearch(rows: RecepcionRow[], q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return rows
  return rows.filter(
    (r) =>
      r.numeroGuia.toLowerCase().includes(s) ||
      (r.proveedor?.nombre ?? '').toLowerCase().includes(s) ||
      (r.predio?.nombre ?? '').toLowerCase().includes(s)
  )
}

export function RecepcionClient({
  rows,
  largoNominal,
  kpis,
}: {
  rows: RecepcionRow[]
  largoNominal?: number
  kpis?: ReactNode
}) {
  const eliminar = useEliminarRecepcion()
  const [searchTerm, setSearchTerm] = useState('')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [informeRow, setInformeRow] = useState<RecepcionRow | null>(null)

  const filtered = useMemo(() => {
    const byDate = filterByDates(rows, fechaDesde, fechaHasta)
    return filterSearch(byDate, searchTerm)
  }, [rows, searchTerm, fechaDesde, fechaHasta])

  const totales = useMemo(() => {
    let ok = 0
    let rej = 0
    for (const r of filtered) {
      ok += r.m3Jas
      rej += r.m3Rechazo
    }
    return { ok, rej }
  }, [filtered])

  // Gráficos: m³ JAS aceptado y % de rechazo por proveedor en el período filtrado
  const porProveedor = useMemo(() => {
    const mapa = new Map<string, { ok: number; rej: number }>()
    for (const r of filtered) {
      const nombre = r.proveedor?.nombre ?? 'Sin proveedor'
      const acc = mapa.get(nombre) ?? { ok: 0, rej: 0 }
      acc.ok += r.m3Jas
      acc.rej += r.m3Rechazo
      mapa.set(nombre, acc)
    }
    return Array.from(mapa, ([nombre, v]) => ({ nombre, ...v }))
  }, [filtered])

  const barrasVolumen = useMemo(
    () =>
      porProveedor
        .filter((p) => p.ok > 0)
        .sort((a, b) => b.ok - a.ok)
        .map((p) => ({ label: p.nombre, value: p.ok, display: fmtM3Jas(p.ok) })),
    [porProveedor]
  )

  const barrasRechazo = useMemo(
    () =>
      porProveedor
        .filter((p) => p.ok + p.rej > 0 && p.rej > 0)
        .map((p) => ({ label: p.nombre, value: p.rej / (p.ok + p.rej) }))
        .sort((a, b) => b.value - a.value)
        .map((p) => ({ ...p, display: fmtPct(p.value, 1) })),
    [porProveedor]
  )

  const pctRechazoTotal = totales.ok + totales.rej > 0 ? totales.rej / (totales.ok + totales.rej) : 0

  async function exportExcel() {
    if (filtered.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    let name = 'recepcion_trozos'
    if (fechaDesde && fechaHasta) name += `_${fechaDesde}_${fechaHasta}`
    else if (fechaDesde) name += `_desde_${fechaDesde}`
    else if (fechaHasta) name += `_hasta_${fechaHasta}`
    ;(await import('@/lib/recepcion-export')).exportRecepcionesExcel(filtered, name)
  }

  const hayFiltros = fechaDesde !== '' || fechaHasta !== getLocalDateISO() || searchTerm.trim() !== ''

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recepción de trozos"
        description="Gestión de ingresos de materia prima."
        actions={
          <>
            <ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />
            <Button asChild>
              <Link href="/dashboard/recepcion/nuevo">
                <Plus aria-hidden />
                Nueva recepción
              </Link>
            </Button>
          </>
        }
      />

      {kpis}

      <FilterBar
        actions={
          hayFiltros ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFechaDesde('')
                setFechaHasta(getLocalDateISO())
                setSearchTerm('')
              }}
            >
              Limpiar
            </Button>
          ) : null
        }
      >
        <FilterField label="Buscar" htmlFor="rec-buscar">
          <div className="relative w-full min-w-[240px] sm:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input
              id="rec-buscar"
              placeholder="Guía, proveedor o predio..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </FilterField>
        <FilterField label="Fecha inicial" htmlFor="rec-desde">
          <Input
            id="rec-desde"
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="w-40"
          />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="rec-hasta">
          <Input
            id="rec-hasta"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="w-40"
            min={fechaDesde || undefined}
          />
        </FilterField>
      </FilterBar>

      <TableShell
        title="Guías del período"
        meta={
          <Chip tone="madera">
            {fmtEntero(filtered.length)} {filtered.length === 1 ? 'guía' : 'guías'} · {fmtM3Jas(totales.ok)} m³ JAS
          </Chip>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>N° guía</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Predio</TableHead>
              <TableHead className="text-right">Cantidad (m³ JAS)</TableHead>
              <TableHead className="text-right">Rechazados (m³ JAS)</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={8}>
                {searchTerm.trim() ? 'Sin resultados para la búsqueda.' : 'Sin registros en el período seleccionado.'}
              </TableEmptyRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-sm">{r.id}</TableCell>
                  <TableCell className="whitespace-nowrap">{fmtFecha(r.fecha)}</TableCell>
                  <TableCell className="font-mono">{r.numeroGuia}</TableCell>
                  <TableCell className="max-w-[200px] truncate" title={r.proveedor?.nombre ?? undefined}>
                    {r.proveedor?.nombre ?? '—'}
                  </TableCell>
                  <TableCell className="max-w-[160px] truncate" title={r.predio?.nombre ?? undefined}>
                    {r.predio?.nombre ?? '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3Jas(r.m3Jas)}</TableCell>
                  <TableCell className="text-right tabular-nums text-destructive">{fmtM3Jas(r.m3Rechazo)}</TableCell>
                  <TableCell>
                    <RowActions
                      onView={() => setInformeRow(r)}
                      editHref={`/dashboard/recepcion/${r.id}/editar`}
                      onDelete={() => eliminar(String(r.id))}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
            {filtered.length > 0 && (
              <TableRow className="border-t-2 border-border bg-muted/30 font-medium">
                <TableCell colSpan={5} className="text-right">
                  Totales
                </TableCell>
                <TableCell className="text-right tabular-nums">{fmtM3Jas(totales.ok)}</TableCell>
                <TableCell className="text-right tabular-nums text-destructive">{fmtM3Jas(totales.rej)}</TableCell>
                <TableCell />
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableShell>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartPanel
          className="lg:col-span-2"
          title="m³ JAS por proveedor"
          description="Volumen aceptado en el período filtrado."
        >
          <BarList items={barrasVolumen} max={8} formatOtros={(n) => fmtM3Jas(n)} />
        </ChartPanel>
        <ChartPanel title="Rechazo por proveedor" description="Rechazo sobre el total recepcionado de cada proveedor.">
          {barrasRechazo.length > 0 ? (
            <>
              <BarList items={barrasRechazo.slice(0, 6)} tone="destructive" max={6} apilado escala={Math.max(...barrasRechazo.map((b) => b.value))} />
              <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                Rechazo total del período:{' '}
                <span className="font-semibold text-destructive tabular-nums">{fmtPct(pctRechazoTotal, 1)}</span> (
                {fmtM3Jas(totales.rej)} m³ JAS)
              </p>
            </>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Sin rechazos en el período.</p>
          )}
        </ChartPanel>
      </div>

      <RecepcionInformeDialog
        open={!!informeRow}
        onOpenChange={(o) => !o && setInformeRow(null)}
        row={informeRow}
        largoNominal={largoNominal}
      />
    </div>
  )
}
