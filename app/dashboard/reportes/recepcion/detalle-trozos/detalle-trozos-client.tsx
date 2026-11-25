'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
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
import { ArrowLeft, Download, FileText, Search } from 'lucide-react'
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

export function DetalleTrozosReportClient({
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
    let cant = 0
    let m3 = 0
    for (const r of filtered) {
      m3 += r.m3Jas
      for (const d of r.detalles) cant += d.cantidad
    }
    return { cant, m3 }
  }, [filtered])

  async function exportExcel() {
    if (filtered.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    let name = 'reporte_detalle_recepcion_trozos'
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
      <header className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
          <Link href="/dashboard/reportes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a reportes
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Detalle de recepción de trozos</h1>
          <p className="mt-1 text-muted-foreground">
            Informe por guía con detalle por medida y trozo. Mismo formato del módulo de recepción.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="relative w-full min-w-[200px] sm:max-w-md">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por guía, proveedor o predio..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha desde</span>
            <Input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha hasta</span>
            <Input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-40"
              min={fechaDesde || undefined}
            />
          </div>
        </div>
        <Button type="button" variant="outline" onClick={exportExcel}>
          <Download className="mr-2 h-4 w-4" />
          Exportar Excel
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
        <div className="rounded-lg border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Guías en el período</p>
          <p className="text-2xl font-semibold tabular-nums">{filtered.length}</p>
        </div>
        <div className="rounded-lg border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Total Mts³ JAS (período)</p>
          <p className="text-2xl font-semibold tabular-nums">{formatNumberChile(totales.m3, 3)}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>N° Guía</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Predio</TableHead>
              <TableHead className="text-right">Cant. trozos</TableHead>
              <TableHead className="text-right">Mts³ JAS</TableHead>
              <TableHead className="w-[100px] text-right">Informe</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No hay recepciones para los filtros seleccionados.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => {
                const cantTrozos = r.detalles.reduce((s, d) => s + d.cantidad, 0)
                return (
                  <TableRow key={r.id}>
                    <TableCell>{formatDateCL(r.fecha)}</TableCell>
                    <TableCell className="font-medium">{r.numeroGuia}</TableCell>
                    <TableCell>{r.proveedor?.nombre ?? '—'}</TableCell>
                    <TableCell>{r.predio?.nombre ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{cantTrozos}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumberChile(r.m3Jas, 3)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setInformeRow(r)}
                      >
                        <FileText className="mr-1 h-4 w-4" />
                        Ver
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <RecepcionInformeDialog
        open={informeRow != null}
        onOpenChange={(open) => {
          if (!open) setInformeRow(null)
        }}
        row={informeRow}
        largoNominal={largoNominal}
      />
    </div>
  )
}
