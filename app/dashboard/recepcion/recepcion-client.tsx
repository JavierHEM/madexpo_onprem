'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { RecepcionInformeDialog } from '@/components/recepcion/recepcion-informe-dialog'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import type { RecepcionRow } from '@/lib/recepcion-types'
import { Download, FileText, Pencil, Plus, Search } from 'lucide-react'
import { RecepcionDeleteButton } from './recepcion-delete-button'
import { toast } from 'sonner'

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
}: {
  rows: RecepcionRow[]
  largoNominal?: number
}) {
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

  async function exportExcel() {
    if (filtered.length === 0) {
      toast('No hay datos para exportar')
      return
    }
    let name = 'recepcion_trozos'
    if (fechaDesde && fechaHasta) name += `_${fechaDesde}_${fechaHasta}`
    else if (fechaDesde) name += `_desde_${fechaDesde}`
    else if (fechaHasta) name += `_hasta_${fechaHasta}`
    try {
      (await import('@/lib/recepcion-export')).exportRecepcionesExcel(filtered, name)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Recepción de Trozos</h1>
        <p className="mt-1 text-muted-foreground">Gestión de ingresos de materia prima.</p>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="relative w-full min-w-[200px] sm:max-w-md">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por Guía, Proveedor o Predio..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha Desde</span>
            <Input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha Hasta</span>
            <Input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-40"
              min={fechaDesde || undefined}
            />
          </div>
          {(fechaDesde ||
            fechaHasta !== getLocalDateISO() ||
            searchTerm.trim() !== '') && (
            <Button
              type="button"
              variant="ghost"
              className="self-end"
              onClick={() => {
                setFechaDesde('')
                setFechaHasta(getLocalDateISO())
                setSearchTerm('')
              }}
            >
              Limpiar
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={exportExcel}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button
            asChild
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Link href="/dashboard/recepcion/nuevo">
              <Plus className="mr-2 h-4 w-4" />
              Nueva Recepción
            </Link>
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="border-b bg-muted/50 hover:bg-muted/50">
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">ID</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Fecha</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">N° Guía</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Proveedor</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Predio</TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                Cantidad (M³ JAS)
              </TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                Rechazados (M³ JAS)
              </TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  No hay recepciones para los filtros seleccionados.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-b border-border/60">
                  <TableCell className="font-mono text-sm">{r.id}</TableCell>
                  <TableCell>{formatDateCL(r.fecha)}</TableCell>
                  <TableCell className="font-mono">{r.numeroGuia}</TableCell>
                  <TableCell className="max-w-[200px] truncate" title={r.proveedor?.nombre ?? undefined}>
                    {r.proveedor?.nombre ?? '—'}
                  </TableCell>
                  <TableCell className="max-w-[160px] truncate" title={r.predio?.nombre ?? undefined}>
                    {r.predio?.nombre ?? '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumberChile(r.m3Jas, 4)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-red-500 dark:text-red-400">
                    {formatNumberChile(r.m3Rechazo, 5)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        title="Ver informe / imprimir"
                        onClick={() => setInformeRow(r)}
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground"
                        title="Editar"
                        asChild
                      >
                        <Link href={`/dashboard/recepcion/${r.id}/editar`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                      <RecepcionDeleteButton id={String(r.id)} />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
            {filtered.length > 0 && (
              <TableRow className="border-t-2 border-border bg-muted/30 font-medium">
                <TableCell colSpan={5} className="text-right">
                  Totales:
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumberChile(totales.ok, 1)}
                </TableCell>
                <TableCell className="text-right tabular-nums text-red-500 dark:text-red-400">
                  {formatNumberChile(totales.rej, 1)}
                </TableCell>
                <TableCell />
              </TableRow>
            )}
          </TableBody>
        </Table>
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
