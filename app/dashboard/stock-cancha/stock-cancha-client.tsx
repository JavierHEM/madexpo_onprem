'use client'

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
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Calendar, Download, Layers } from 'lucide-react'
import { toast } from 'sonner'

export type StockCanchaRow = {
  id: string
  fecha: string
  m3Recepcion: string
  m3Descortezado: string
  m3AserrioConsumo: string
  m3StockCancha: string
}

const ITEMS_PER_PAGE = 15

export function StockCanchaClient({
  rows,
  kpis,
}: {
  rows: StockCanchaRow[]
  kpis: { stockDia: number; stockMes: number }
}) {
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      const d = r.fecha.slice(0, 10)
      if (fechaDesde && d < fechaDesde) return false
      if (fechaHasta && d > fechaHasta) return false
      return true
    })
  }, [rows, fechaDesde, fechaHasta])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  async function exportExcel() {
    if (filtered.length === 0) return
    const data = filtered.map((r) => ({
      Fecha: formatDateCL(r.fecha),
      'Total Recepción (m³ JAS)': Number(r.m3Recepcion),
      'Consumo descortezado (m³)': Number(r.m3Descortezado),
      'Consumo Aserradero (m³)': Number(r.m3AserrioConsumo),
      'Stock en Cancha (m³)': Number(r.m3StockCancha),
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(data)
    XLSX.utils.book_append_sheet(wb, ws, 'Stock en cancha')
    const desde = fechaDesde || 'inicio'
    const hasta = fechaHasta || 'hoy'
    XLSX.writeFile(wb, `stock_cancha_${desde}_${hasta}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="relative rounded-lg border border-border bg-card px-4 py-5 pr-12 shadow-sm">
          <Calendar className="absolute right-3 top-3 h-5 w-5 text-primary/90" />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Stock en Cancha x Día
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums">
            {formatNumberChile(kpis.stockDia, 3)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">m³ JAS · hoy (recepción − descortezado)</p>
        </div>
        <div className="relative rounded-lg border border-border bg-card px-4 py-5 pr-12 shadow-sm">
          <Layers className="absolute right-3 top-3 h-5 w-5 text-primary/90" />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Stock en Cancha x Mes
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums">
            {formatNumberChile(kpis.stockMes, 3)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            m³ JAS · acumulado del mes (suma de diferenciales diarios)
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="sc-desde" className="text-xs text-muted-foreground">
              Filtrado por fecha
            </Label>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Input
                id="sc-desde"
                type="date"
                value={fechaDesde}
                onChange={(e) => {
                  setFechaDesde(e.target.value)
                  setPage(1)
                }}
                className="w-auto"
              />
              <span className="text-sm text-muted-foreground">—</span>
              <Input
                type="date"
                value={fechaHasta}
                onChange={(e) => {
                  setFechaHasta(e.target.value)
                  setPage(1)
                }}
                className="w-auto"
              />
            </div>
          </div>
          {(fechaDesde || fechaHasta !== getLocalDateISO()) && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFechaDesde('')
                setFechaHasta(getLocalDateISO())
                setPage(1)
              }}
            >
              Limpiar
            </Button>
          )}
        </div>
        <Button type="button" variant="outline" onClick={exportExcel} disabled={filtered.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Excel
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Total Recepción</TableHead>
              <TableHead className="text-right">Consumo descortezado</TableHead>
              <TableHead className="text-right">Consumo Aserradero</TableHead>
              <TableHead className="text-right">Stock en Cancha</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">{formatDateCL(r.fecha)}</TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {formatNumberChile(r.m3Recepcion, 3)}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {formatNumberChile(r.m3Descortezado, 3)}
                </TableCell>
                <TableCell className="text-right font-mono text-sm text-muted-foreground">
                  {formatNumberChile(r.m3AserrioConsumo, 3)}
                </TableCell>
                <TableCell className="text-right font-mono text-sm font-semibold">
                  {formatNumberChile(r.m3StockCancha, 3)}
                </TableCell>
              </TableRow>
            ))}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  No hay datos de stock en cancha para el rango seleccionado
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {filtered.length} día{filtered.length === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Anterior
            </Button>
            <span>
              {currentPage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Siguiente
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
