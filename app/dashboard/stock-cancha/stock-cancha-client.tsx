'use client'

import { useMemo, useState } from 'react'
import { Calendar, Layers } from 'lucide-react'
import { toast } from 'sonner'
import {
  ExportButtons,
  FilterBar,
  FilterField,
  KpiCard,
  KpiGrid,
  PageHeader,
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
import { fmtEntero, fmtFecha, fmtM3Jas } from '@/lib/formato'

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
    const r4 = (v: unknown) => Math.round(Number(v) * 10_000) / 10_000
    const data = filtered.map((r) => ({
      Fecha: formatDateCL(r.fecha),
      'Total Recepción (m³ JAS)': r4(r.m3Recepcion),
      'Consumo descortezado (m³)': r4(r.m3Descortezado),
      'Consumo Aserradero (m³)': r4(r.m3AserrioConsumo),
      'Stock en Cancha (m³)': r4(r.m3StockCancha),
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
      <PageHeader
        title="Stock en cancha"
        description="Diferencia automática entre m³ JAS recepcionados y m³ ingresados a descortezado. Solo consulta; se actualiza al registrar recepción o descortezado. El consumo de aserradero se muestra como referencia y no entra en el cálculo."
        actions={<ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />}
      />

      <KpiGrid cols={2}>
        <KpiCard
          label="Stock en cancha por día"
          value={fmtM3Jas(kpis.stockDia)}
          hint="m³ JAS · hoy (recepción − descortezado)"
          icon={Calendar}
          tone="primary"
        />
        <KpiCard
          label="Stock en cancha por mes"
          value={fmtM3Jas(kpis.stockMes)}
          hint="m³ JAS · acumulado del mes (suma de diferenciales diarios)"
          icon={Layers}
          tone="primary"
        />
      </KpiGrid>

      <FilterBar
        actions={
          fechaDesde || fechaHasta !== getLocalDateISO() ? (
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
          ) : null
        }
      >
        <FilterField label="Fecha inicial" htmlFor="sc-desde">
          <Input
            id="sc-desde"
            type="date"
            value={fechaDesde}
            onChange={(e) => {
              setFechaDesde(e.target.value)
              setPage(1)
            }}
            className="w-40"
          />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="sc-hasta">
          <Input
            id="sc-hasta"
            type="date"
            value={fechaHasta}
            min={fechaDesde || undefined}
            onChange={(e) => {
              setFechaHasta(e.target.value)
              setPage(1)
            }}
            className="w-40"
          />
        </FilterField>
      </FilterBar>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Total recepción</TableHead>
              <TableHead className="text-right">Consumo descortezado</TableHead>
              <TableHead className="text-right">Consumo aserradero</TableHead>
              <TableHead className="text-right">Stock en cancha</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">{fmtFecha(r.fecha)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtM3Jas(r.m3Recepcion)}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtM3Jas(r.m3Descortezado)}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {fmtM3Jas(r.m3AserrioConsumo)}
                </TableCell>
                <TableCell className="text-right tabular-nums font-semibold">{fmtM3Jas(r.m3StockCancha)}</TableCell>
              </TableRow>
            ))}
            {pageRows.length === 0 && (
              <TableEmptyRow colSpan={5}>Sin registros en el período seleccionado.</TableEmptyRow>
            )}
          </TableBody>
        </Table>
      </TableShell>

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {fmtEntero(filtered.length)} día{filtered.length === 1 ? '' : 's'}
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
