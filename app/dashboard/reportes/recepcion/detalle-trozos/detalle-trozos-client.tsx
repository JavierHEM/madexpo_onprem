'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { toast } from 'sonner'
import {
  ExportButtons,
  FilterBar,
  FilterField,
  KpiCard,
  KpiGrid,
  PageHeader,
  RowActions,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RecepcionInformeDialog } from '@/components/recepcion/recepcion-informe-dialog'
import { getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3Jas } from '@/lib/formato'
import type { RecepcionRow } from '@/lib/recepcion-types'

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
      <PageHeader
        title="Detalle de recepción de trozos"
        description="Informe por guía con detalle por medida y trozo. Mismo formato del módulo de recepción."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />}
      />

      <FilterBar>
        <FilterField label="Buscar" htmlFor="dt-buscar">
          <div className="relative w-full min-w-[240px] sm:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input
              id="dt-buscar"
              placeholder="Guía, proveedor o predio..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </FilterField>
        <FilterField label="Fecha inicial" htmlFor="dt-desde">
          <Input
            id="dt-desde"
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="w-40"
          />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="dt-hasta">
          <Input
            id="dt-hasta"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="w-40"
            min={fechaDesde || undefined}
          />
        </FilterField>
      </FilterBar>

      <KpiGrid cols={2}>
        <KpiCard label="Guías en el período" value={fmtEntero(filtered.length)} />
        <KpiCard label="Total Mts³ JAS (período)" value={fmtM3Jas(totales.m3)} />
      </KpiGrid>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>N° guía</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Predio</TableHead>
              <TableHead className="text-right">Cant. trozos</TableHead>
              <TableHead className="text-right">Mts³ JAS</TableHead>
              <TableHead className="w-[100px] text-right">Informe</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={7}>
                {searchTerm.trim() ? 'Sin resultados para la búsqueda.' : 'Sin registros en el período seleccionado.'}
              </TableEmptyRow>
            ) : (
              filtered.map((r) => {
                const cantTrozos = r.detalles.reduce((s, d) => s + d.cantidad, 0)
                return (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap">{fmtFecha(r.fecha)}</TableCell>
                    <TableCell className="font-medium">{r.numeroGuia}</TableCell>
                    <TableCell>{r.proveedor?.nombre ?? '—'}</TableCell>
                    <TableCell>{r.predio?.nombre ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(cantTrozos)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtM3Jas(r.m3Jas)}</TableCell>
                    <TableCell>
                      <RowActions onView={() => setInformeRow(r)} />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </TableShell>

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
