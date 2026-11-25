'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { KpiScorecardStrip } from '@/components/kpi/kpi-scorecard-strip'
import { SalidasListActions } from '@/components/ventas-salidas/salidas-list-actions'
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
import { formatDateTimeCL, getLocalDateISO } from '@/lib/date'
import type { SalidaListRow, SalidasListKpis } from '@/lib/salidas-list-types'
import type { SalidasScorecardGlobal } from '@/lib/server/salidas-scorecard'
import { SALIDA_DOC_ESTADO, SALIDA_TIPO } from '@/lib/salida-constants'
import { Download } from 'lucide-react'
import { toast } from 'sonner'

function labelTipo(tipo: string): string {
  if (tipo === SALIDA_TIPO.venta) return 'Venta'
  if (tipo === SALIDA_TIPO.traslado) return 'Traslado'
  if (tipo === SALIDA_TIPO.muestra) return 'Muestra'
  return tipo
}

function labelEstado(estado: string): string {
  if (estado === SALIDA_DOC_ESTADO.confirmada) return 'Confirmada'
  if (estado === SALIDA_DOC_ESTADO.borrador) return 'Borrador'
  if (estado === SALIDA_DOC_ESTADO.anulada) return 'Anulada'
  return estado
}

type Props = {
  rows: SalidaListRow[]
  listKpis: SalidasListKpis
  globalKpi: SalidasScorecardGlobal
  initialDesde: string
  initialHasta: string
}

export function SalidasListView({ rows, listKpis, globalKpi, initialDesde, initialHasta }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [desde, setDesde] = useState(initialDesde)
  const [hasta, setHasta] = useState(initialHasta)

  const basePath = '/dashboard/ventas-salidas'
  const hasFilter = Boolean(initialDesde || initialHasta)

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

  const filterScorecards = useMemo(
    () => [
      {
        label: 'Documentos',
        value: String(listKpis.total),
        hint: hasFilter ? 'En el rango filtrado' : 'Últimos 500 registros',
      },
      {
        label: 'Borradores',
        value: String(listKpis.borradores),
        variant: 'muted' as const,
      },
      {
        label: 'Confirmadas',
        value: String(listKpis.confirmadas),
        variant: 'primary' as const,
      },
      { label: 'Anuladas', value: String(listKpis.anuladas) },
      {
        label: 'Líneas (paquetes)',
        value: String(listKpis.lineasTotales),
        hint: 'Suma de líneas en el filtro',
      },
    ],
    [listKpis, hasFilter]
  )

  async function exportExcel() {
    const data = rows.map((r) => ({
      'N° documento': r.numeroDocumento,
      'Fecha / hora': formatDateTimeCL(r.fechaHora),
      Cliente: r.cliente || '—',
      Tipo: labelTipo(r.tipoSalida),
      Estado: labelEstado(r.estado),
      Líneas: r.lineasCount,
      ID: r.id,
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Salidas')
    let name = `salidas_${getLocalDateISO()}`
    if (initialDesde || initialHasta) {
      name += `_${initialDesde || 'inicio'}_${initialHasta || 'fin'}`
    }
    XLSX.writeFile(wb, `${name}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Resumen operativo</h2>
        <KpiScorecardStrip
          items={[
            {
              label: 'Borradores (total)',
              value: String(globalKpi.borradores),
              hint: 'Pendientes de confirmar',
            },
            {
              label: 'Confirmadas (total)',
              value: String(globalKpi.confirmadas),
              variant: 'primary',
            },
            {
              label: 'Hoy · confirmadas',
              value: String(globalKpi.docsConfirmadosHoy),
              hint: `${globalKpi.paquetesLineasHoy} paquetes`,
            },
            {
              label: 'Mes · confirmadas',
              value: String(globalKpi.docsConfirmadosMes),
              hint: `${globalKpi.paquetesLineasMes} paquetes`,
            },
          ]}
        />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">
          {hasFilter ? 'Resultado del filtro' : 'Listado'}
        </h2>
        <KpiScorecardStrip items={filterScorecards} />
      </div>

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
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={exportExcel}
            disabled={rows.length === 0}
          >
            <Download className="h-4 w-4" />
            Exportar Excel
          </Button>
        </div>
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N° documento</TableHead>
              <TableHead>Fecha / hora</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Líneas</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">
                  {hasFilter
                    ? 'No hay documentos en el período seleccionado.'
                    : 'No hay documentos. Cree un borrador para comenzar.'}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs font-medium">
                    {d.numeroDocumento}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDateTimeCL(d.fechaHora)}
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate">{d.cliente || '—'}</TableCell>
                  <TableCell>{labelTipo(d.tipoSalida)}</TableCell>
                  <TableCell>
                    <span
                      className={
                        d.estado === SALIDA_DOC_ESTADO.confirmada
                          ? 'font-medium text-primary'
                          : d.estado === SALIDA_DOC_ESTADO.borrador
                            ? 'text-foreground'
                            : 'text-muted-foreground'
                      }
                    >
                      {labelEstado(d.estado)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">{d.lineasCount}</TableCell>
                  <TableCell className="text-right">
                    <SalidasListActions id={d.id} estado={d.estado} cliente={d.cliente} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {rows.length >= 500 ? (
        <p className="text-xs text-muted-foreground">
          Se muestran hasta 500 registros. Acote el rango de fechas para ver el detalle completo.
        </p>
      ) : null}
    </div>
  )
}
