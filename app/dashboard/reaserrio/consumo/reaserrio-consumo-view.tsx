'use client'

import { useMemo, useState } from 'react'
import { ExportButtons, FilterBar, FilterField, TableEmptyRow, TableShell, RowActions } from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { ReaserrioConsumoForm } from './reaserrio-consumo-form'
import { getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import { deleteReaserrio } from '@/lib/actions/reaserrio'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, Plus } from 'lucide-react'
import { toast } from 'sonner'

export type ReaserrioConsumoRow = {
  id: string
  fecha: string
  maquinaId: string
  maquinaNombre: string | null
  observaciones: string | null
  totalPiezas: number
  mts3: string
  entradas: {
    aserrioPaqueteId: string
    cantidad: number
    mts3: string
    paquete: { etiqueta: string; codigoQr: string }
  }[]
}

function filterByDates(rows: ReaserrioConsumoRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

export function ReaserrioConsumoView({
  machines,
  registros,
}: {
  machines: {
    id: string
    nombre: string
    sector: string | null
    codigo: string | null
  }[]
  registros: ReaserrioConsumoRow[]
}) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<ReaserrioConsumoRow | null>(null)
  const [viewing, setViewing] = useState<ReaserrioConsumoRow | null>(null)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)

  const filtered = useMemo(() => filterByDates(registros, fechaDesde, fechaHasta), [registros, fechaDesde, fechaHasta])

  const editPayload = editing
    ? {
        id: editing.id,
        fecha: editing.fecha,
        maquinaId: editing.maquinaId,
        observaciones: editing.observaciones,
        paqueteIds: editing.entradas.map((e) => e.aserrioPaqueteId),
        lineas: editing.entradas.map((e) => ({
          id: e.aserrioPaqueteId,
          etiqueta: e.paquete.etiqueta,
          codigoQr: e.paquete.codigoQr,
          cantidadPiezas: e.cantidad,
          mts3: e.mts3,
          productoNombre: null,
        })),
      }
    : undefined

  async function exportExcel() {
    if (filtered.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    const historialRows = filtered.map((r) => ({
      Fecha: fmtFecha(r.fecha),
      Máquina: r.maquinaNombre ?? '—',
      'Piezas total': r.totalPiezas,
      'M³': parseFloat(r.mts3),
    }))
    const detalleRows: Record<string, string | number>[] = []
    filtered.forEach((r) => {
      r.entradas.forEach((e) => {
        detalleRows.push({
          Fecha: fmtFecha(r.fecha),
          Código: e.paquete.codigoQr,
          Etiqueta: e.paquete.etiqueta,
          Piezas: e.cantidad,
          'M³': parseFloat(e.mts3),
        })
      })
    })
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(historialRows), 'Historial')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detalleRows), 'Detalle')
    let fileName = 're_aserradero_consumo'
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Historial de consumo (paquetes aserradero)</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setTiempoMuertoOpen(true)}
            className="border-border"
            title="Registrar parada o tiempo muerto (mismo formulario que en Maestros)"
          >
            <Clock className="mr-2 h-4 w-4" />
            Tiempos muertos
          </Button>
          <ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />
          <Button
            type="button"
            onClick={() => {
              setEditing(null)
              setIsFormOpen((o) => !o)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            {isFormOpen ? 'Ocultar formulario' : 'Registrar consumo'}
          </Button>
        </div>
      </div>

      <FilterBar>
        <FilterField label="Fecha inicial" htmlFor="rec-f1">
          <Input id="rec-f1" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="rec-f2">
          <Input
            id="rec-f2"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            min={fechaDesde || undefined}
          />
        </FilterField>
        {(fechaDesde || fechaHasta !== getLocalDateISO()) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFechaDesde('')
              setFechaHasta(getLocalDateISO())
            }}
          >
            Limpiar
          </Button>
        )}
        <div className="ml-auto text-xs text-muted-foreground">{fmtEntero(filtered.length)} registro(s)</div>
      </FilterBar>

      {isFormOpen && (
        <div className="dashboard-panel">
          <ReaserrioConsumoForm
            machines={machines}
            registro={editPayload}
            onDone={() => {
              setIsFormOpen(false)
              setEditing(null)
              router.refresh()
            }}
          />
        </div>
      )}

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead>Piezas</TableHead>
              <TableHead className="text-right">M³</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={5}>No hay registros de consumo.</TableEmptyRow>
            ) : (
              filtered.map((reg) => (
                <TableRow key={reg.id} className="border-border">
                  <TableCell className="font-medium">{fmtFecha(reg.fecha)}</TableCell>
                  <TableCell>{reg.maquinaNombre ?? '—'}</TableCell>
                  <TableCell className="tabular-nums">{fmtEntero(reg.totalPiezas)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(reg.mts3))}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <RowActions
                        onView={() => setViewing(reg)}
                        onEdit={() => {
                          setEditing(reg)
                          setIsFormOpen(true)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        onDelete={() =>
                          void deleteRecord({
                            title: 'Eliminar registro de consumo',
                            description:
                              'Se eliminará este registro y sus datos asociados. Esta acción no se puede deshacer.',
                            action: () => deleteReaserrio(reg.id),
                          })
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="shrink-0 border-b px-6 py-4">
            <DialogTitle>Detalle de consumo — re-aserrío</DialogTitle>
            {viewing && (
              <p className="text-sm text-muted-foreground">
                Registro del {fmtFecha(viewing.fecha)}
                {viewing.maquinaNombre ? ` · ${viewing.maquinaNombre}` : ''}
              </p>
            )}
          </DialogHeader>
          {viewing && (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Fecha</dt>
                  <dd className="mt-0.5 text-sm font-medium">{fmtFecha(viewing.fecha)}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Máquina</dt>
                  <dd className="mt-0.5 text-sm font-medium">{viewing.maquinaNombre ?? '—'}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Total piezas</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{fmtEntero(viewing.totalPiezas)}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Total m³</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{fmtM3(parseFloat(viewing.mts3))}</dd>
                </div>
              </dl>

              {viewing.observaciones?.trim() ? (
                <div className="rounded-lg border border-dashed px-3 py-2.5">
                  <p className="text-xs font-medium text-muted-foreground">Observaciones</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{viewing.observaciones.trim()}</p>
                </div>
              ) : null}

              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Paquetes de aserradero ({viewing.entradas.length})
                  </h3>
                </div>
                <TableShell>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10 text-center font-semibold text-foreground">#</TableHead>
                        <TableHead className="min-w-[140px] font-semibold text-foreground">Código QR</TableHead>
                        <TableHead className="min-w-[200px] font-semibold text-foreground">Etiqueta</TableHead>
                        <TableHead className="w-24 text-right font-semibold text-foreground">Piezas</TableHead>
                        <TableHead className="w-28 text-right font-semibold text-foreground">m³</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {viewing.entradas.map((e, i) => (
                        <TableRow key={`${viewing.id}-${e.aserrioPaqueteId}`}>
                          <TableCell className="text-center text-muted-foreground tabular-nums">{i + 1}</TableCell>
                          <TableCell className="font-mono text-xs leading-relaxed">{e.paquete.codigoQr}</TableCell>
                          <TableCell className="max-w-[280px] text-sm leading-snug text-muted-foreground">
                            <span className="line-clamp-3 break-words" title={e.paquete.etiqueta}>
                              {e.paquete.etiqueta}
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{fmtEntero(e.cantidad)}</TableCell>
                          <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(e.mts3))}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="border-t-2 bg-muted/40 font-medium hover:bg-muted/40">
                        <TableCell colSpan={3} className="text-right text-sm">
                          Totales
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{fmtEntero(viewing.totalPiezas)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(viewing.mts3))}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableShell>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={machines}
        modulo="reaserrio"
        editing={null}
      />
    </div>
  )
}
