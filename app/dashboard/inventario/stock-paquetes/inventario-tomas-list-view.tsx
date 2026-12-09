'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  ExportButtons,
  FilterBar,
  FilterField,
  KpiCard,
  KpiGrid,
  RowActions,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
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
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha } from '@/lib/formato'
import type { InventarioTomaListRow } from '@/lib/inventario-tomas-types'
import type { InventarioTomasKpis } from '@/lib/server/inventario-tomas-list'
import { toast } from 'sonner'
import { useCanEdit } from '@/hooks/use-can-edit'

type Props = {
  rows: InventarioTomaListRow[]
  kpis: InventarioTomasKpis
  initialDesde: string
  initialHasta: string
}

export function InventarioTomasListView({ rows, kpis, initialDesde, initialHasta }: Props) {
  const router = useRouter()
  const canEdit = useCanEdit()
  const [pending, startTransition] = useTransition()
  const [desde, setDesde] = useState(initialDesde)
  const [hasta, setHasta] = useState(initialHasta)

  const basePath = '/dashboard/inventario/stock-paquetes'

  function applyFilters() {
    const params = new URLSearchParams()
    if (desde) params.set('desde', desde)
    if (hasta) params.set('hasta', hasta)
    const q = params.toString()
    startTransition(() => {
      router.push(q ? `${basePath}?${q}` : basePath)
    })
  }

  function clearFilters() {
    setDesde('')
    setHasta('')
    startTransition(() => router.push(basePath))
  }

  const hasFilter = Boolean(initialDesde || initialHasta)

  async function exportListExcel() {
    const data = rows.map((r) => ({
      ID: r.id,
      Fecha: formatDateCL(r.fechaInventario),
      Sector: r.sectorNombre,
      Subsector: r.subsectorNombre,
      Responsable: r.responsableNombre,
      Líneas: r.lineasCount,
      Productos: r.productosCount,
      'Piezas totales': r.totalPiezas,
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Inventarios')
    XLSX.writeFile(wb, `inventarios_tomas_${getLocalDateISO()}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <KpiGrid cols={5}>
        <KpiCard label="Tomas registradas" value={fmtEntero(kpis.tomas)} hint="En el rango filtrado" />
        <KpiCard label="Piezas totales" value={fmtEntero(kpis.totalPiezas)} hint="Suma consolidado" tone="primary" />
        <KpiCard label="Productos distintos" value={fmtEntero(kpis.productosDistintos)} hint="En consolidados" />
        <KpiCard label="Líneas QR" value={fmtEntero(kpis.lineasQr)} hint="Paquetes escaneados" />
        <KpiCard label="Líneas manuales" value={fmtEntero(kpis.lineasManual)} hint="Por producto" />
      </KpiGrid>

      <FilterBar
        actions={
          <>
            <Button type="button" onClick={applyFilters} disabled={pending}>
              Aplicar filtros
            </Button>
            {hasFilter ? (
              <Button type="button" variant="ghost" onClick={clearFilters} disabled={pending}>
                Limpiar
              </Button>
            ) : null}
            <ExportButtons onExcel={exportListExcel} disabled={!rows.length} />
          </>
        }
      >
        <FilterField label="Fecha inicial" htmlFor="inv-desde">
          <Input id="inv-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-40" />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="inv-hasta">
          <Input id="inv-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-40" />
        </FilterField>
      </FilterBar>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Sector / subsector</TableHead>
              <TableHead>Responsable</TableHead>
              <TableHead className="text-right">Líneas</TableHead>
              <TableHead className="text-right">Productos</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="w-[110px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableEmptyRow colSpan={7}>Sin registros en el período seleccionado.</TableEmptyRow>
            ) : (
              rows.map((r) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`${basePath}/${r.id}`)}
                >
                  <TableCell className="whitespace-nowrap">{fmtFecha(r.fechaInventario)}</TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{r.sectorNombre}</div>
                    <div className="text-xs text-muted-foreground">{r.subsectorNombre}</div>
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate text-sm">{r.responsableNombre}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(r.lineasCount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(r.productosCount)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{fmtEntero(r.totalPiezas)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <RowActions viewHref={`${basePath}/${r.id}`} editHref={canEdit ? `${basePath}/${r.id}/editar` : undefined} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <p className="text-xs text-muted-foreground">
        Haga clic en una fila para ver el detalle o use las acciones de la última columna.
      </p>
    </div>
  )
}
