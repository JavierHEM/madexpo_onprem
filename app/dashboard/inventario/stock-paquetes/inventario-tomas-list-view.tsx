'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { KpiScorecardStrip } from '@/components/kpi/kpi-scorecard-strip'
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
import { formatNumberChile } from '@/lib/format'
import type { InventarioTomaListRow } from '@/lib/inventario-tomas-types'
import type { InventarioTomasKpis } from '@/lib/server/inventario-tomas-list'
import { CanEdit } from '@/components/auth/can-edit'
import { Download, Pencil } from 'lucide-react'
import { toast } from 'sonner'

type Props = {
  rows: InventarioTomaListRow[]
  kpis: InventarioTomasKpis
  initialDesde: string
  initialHasta: string
}

export function InventarioTomasListView({ rows, kpis, initialDesde, initialHasta }: Props) {
  const router = useRouter()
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

  const scorecards = useMemo(
    () => [
      { label: 'Tomas registradas', value: String(kpis.tomas), hint: 'En el rango filtrado' },
      {
        label: 'Piezas totales',
        value: formatNumberChile(kpis.totalPiezas, 0),
        hint: 'Suma consolidado',
        variant: 'primary' as const,
      },
      {
        label: 'Productos distintos',
        value: String(kpis.productosDistintos),
        hint: 'En consolidados',
      },
      { label: 'Líneas QR', value: String(kpis.lineasQr), hint: 'Paquetes escaneados' },
      { label: 'Líneas manuales', value: String(kpis.lineasManual), hint: 'Por producto' },
    ],
    [kpis]
  )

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
      <KpiScorecardStrip items={scorecards} />

      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/20 p-4">
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Fecha desde</label>
          <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-[160px]" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Fecha hasta</label>
          <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-[160px]" />
        </div>
        <Button type="button" onClick={applyFilters} disabled={pending}>
          Aplicar filtros
        </Button>
        {hasFilter ? (
          <Button type="button" variant="ghost" onClick={clearFilters} disabled={pending}>
            Limpiar
          </Button>
        ) : null}
        <div className="ml-auto flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="gap-2" onClick={exportListExcel} disabled={!rows.length}>
            <Download className="h-4 w-4" />
            Exportar listado
          </Button>
        </div>
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Sector / Subsector</TableHead>
              <TableHead>Responsable</TableHead>
              <TableHead className="text-right">Líneas</TableHead>
              <TableHead className="text-right">Productos</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="w-[110px]">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">
                  No hay tomas de inventario en el período seleccionado.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => router.push(`${basePath}/${r.id}`)}
                >
                  <TableCell className="whitespace-nowrap">{formatDateCL(r.fechaInventario)}</TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{r.sectorNombre}</div>
                    <div className="text-xs text-muted-foreground">{r.subsectorNombre}</div>
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate text-sm">{r.responsableNombre}</TableCell>
                  <TableCell className="text-right">{r.lineasCount}</TableCell>
                  <TableCell className="text-right">{r.productosCount}</TableCell>
                  <TableCell className="text-right font-medium">{formatNumberChile(r.totalPiezas, 0)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <CanEdit>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 gap-1.5 px-2 text-xs"
                        asChild
                      >
                        <Link href={`${basePath}/${r.id}/editar`}>
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </Link>
                      </Button>
                    </CanEdit>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        Haga clic en una fila para ver el detalle o use Editar en la columna de acciones.
      </p>
    </div>
  )
}
