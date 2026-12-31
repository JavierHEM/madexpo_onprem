'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  ExportButtons,
  FilterBar,
  FilterField,
  KpiCard,
  KpiGrid,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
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
import { fmtEntero } from '@/lib/formato'
import { getSalidaLineasParaExcel } from '@/lib/actions/salidas-excel'
import { FMT_ENTERO_EXCEL, FMT_M3_EXCEL, hojaDetalleConResumen } from '@/lib/excel-resumen-centro'
import type { SalidaLineaExcel } from '@/lib/salidas-excel-types'
import type { SalidaListRow, SalidasListKpis } from '@/lib/salidas-list-types'
import type { SalidasScorecardGlobal } from '@/lib/server/salidas-scorecard'
import { SALIDA_DOC_ESTADO, SALIDA_TIPO } from '@/lib/salida-constants'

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

  async function exportExcel() {
    let lineas: SalidaLineaExcel[]
    let XLSX: typeof import('xlsx')
    try {
      ;[lineas, XLSX] = await Promise.all([
        getSalidaLineasParaExcel(initialDesde || undefined, initialHasta || undefined),
        import('xlsx'),
      ])
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo generar el Excel')
      return
    }
    // Detalle por línea (paquete). Borradores y anuladas se listan, pero el resumen solo cuenta confirmadas (despachado real).
    const detalle = lineas.map((l) => ({
      'N° documento': l.numeroDocumento,
      Fecha: formatDateTimeCL(l.fechaHora),
      Cliente: l.cliente || '—',
      Tipo: labelTipo(l.tipoSalida),
      Estado: labelEstado(l.estado),
      Producto: l.producto || '—',
      'Código QR (paquete)': l.codigoQr,
      Piezas: l.piezas,
      'm³': l.m3,
      'Centro de costo': l.centroCosto,
    }))
    const resumen = lineas
      .filter((l) => l.estado === SALIDA_DOC_ESTADO.confirmada)
      .map((l) => ({
        centro: l.centroCosto,
        producto: l.producto,
        m3: l.m3,
        piezas: l.piezas,
        paquete: l.codigoQr,
      }))
    const wb = XLSX.utils.book_new()
    const wsSalidas = hojaDetalleConResumen(XLSX, detalle, resumen, {
      columnas: [
        'N° documento',
        'Fecha',
        'Cliente',
        'Tipo',
        'Estado',
        'Producto',
        'Código QR (paquete)',
        'Piezas',
        'm³',
        'Centro de costo',
      ],
      anchos: [16, 17, 28, 11, 12, 34, 24, 8, 10, 16],
      formatos: { Piezas: FMT_ENTERO_EXCEL, 'm³': FMT_M3_EXCEL },
    })
    XLSX.utils.book_append_sheet(wb, wsSalidas, 'Salidas')
    const docs = rows.map((r) => ({
      'N° documento': r.numeroDocumento,
      'Fecha / hora': formatDateTimeCL(r.fechaHora),
      Cliente: r.cliente || '—',
      Tipo: labelTipo(r.tipoSalida),
      Estado: labelEstado(r.estado),
      Líneas: r.lineasCount,
      ID: r.id,
    }))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(docs), 'Documentos')
    let name = `salidas_${getLocalDateISO()}`
    if (initialDesde || initialHasta) {
      name += `_${initialDesde || 'inicio'}_${initialHasta || 'fin'}`
    }
    XLSX.writeFile(wb, `${name}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Resumen operativo</h2>
        <KpiGrid>
          <KpiCard label="Borradores (total)" value={fmtEntero(globalKpi.borradores)} hint="Pendientes de confirmar" />
          <KpiCard label="Confirmadas (total)" value={fmtEntero(globalKpi.confirmadas)} tone="primary" />
          <KpiCard
            label="Hoy · confirmadas"
            value={fmtEntero(globalKpi.docsConfirmadosHoy)}
            hint={`${fmtEntero(globalKpi.paquetesLineasHoy)} paquetes`}
          />
          <KpiCard
            label="Mes · confirmadas" tone="madera"
            value={fmtEntero(globalKpi.docsConfirmadosMes)}
            hint={`${fmtEntero(globalKpi.paquetesLineasMes)} paquetes`}
          />
        </KpiGrid>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{hasFilter ? 'Resultado del filtro' : 'Listado'}</h2>
        <KpiGrid cols={5}>
          <KpiCard
            label="Documentos"
            value={fmtEntero(listKpis.total)}
            hint={hasFilter ? 'En el rango filtrado' : 'Últimos 500 registros'}
          />
          <KpiCard label="Borradores" value={fmtEntero(listKpis.borradores)} />
          <KpiCard label="Confirmadas" value={fmtEntero(listKpis.confirmadas)} tone="primary" />
          <KpiCard label="Anuladas" value={fmtEntero(listKpis.anuladas)} />
          <KpiCard
            label="Líneas (paquetes)"
            value={fmtEntero(listKpis.lineasTotales)}
            hint="Suma de líneas en el filtro"
          />
        </KpiGrid>
      </section>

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
            <ExportButtons onExcel={exportExcel} disabled={rows.length === 0} />
          </>
        }
      >
        <FilterField label="Fecha inicial" htmlFor="sal-desde">
          <Input id="sal-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-40" />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="sal-hasta">
          <Input id="sal-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-40" />
        </FilterField>
      </FilterBar>

      <TableShell>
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
              <TableEmptyRow colSpan={7}>
                {hasFilter
                  ? 'Sin registros en el período seleccionado.'
                  : 'Sin documentos. Cree un borrador para comenzar.'}
              </TableEmptyRow>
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
                  <TableCell className="text-right tabular-nums">{fmtEntero(d.lineasCount)}</TableCell>
                  <TableCell>
                    <SalidasListActions id={d.id} estado={d.estado} cliente={d.cliente} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      {rows.length >= 500 ? (
        <p className="text-xs text-muted-foreground">
          Se muestran hasta 500 registros. Acote el rango de fechas para ver el detalle completo.
        </p>
      ) : null}
    </div>
  )
}
