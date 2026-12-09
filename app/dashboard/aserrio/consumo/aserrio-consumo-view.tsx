'use client'

import { useMemo, useState } from 'react'
import { ExportButtons, FilterBar, FilterField, TableEmptyRow, TableShell, RowActions, ResumenGrafico, type SerieGrafico } from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConsumoForm } from '../consumo-form'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3Jas } from '@/lib/formato'
import { useCanEdit } from '@/hooks/use-can-edit'
import { Clock, Plus } from 'lucide-react'
import { toast } from 'sonner'

export type ConsumoRow = {
  id: string
  fecha: string
  total: number
  mts3: string
  entradas: {
    trozoId: string
    cantidad: number
    mts3: string
    trozo: { medida: string }
  }[]
}

type TrozoOpt = { id: string; medida: string; mts3: string }
type MaquinaOpt = { id: string; nombre: string; sector?: string | null }

function filterByDates(rows: ConsumoRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}


const GRAFICO_MEDIDA: SerieGrafico<ConsumoRow> = {
  title: 'm³ JAS consumidos por medida de trozo',
  description: 'Período filtrado.',
  clave: () => null,
  valor: () => 0,
  desglose: (r) => r.entradas.map((e) => [`${e.trozo.medida}"`, parseFloat(e.mts3)]),
}

export function AserrioConsumoView({
  trozos,
  registros,
  maquinas,
}: {
  trozos: TrozoOpt[]
  registros: ConsumoRow[]
  maquinas: MaquinaOpt[]
}) {
  const canEdit = useCanEdit()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<ConsumoRow | null>(null)
  const [viewing, setViewing] = useState<ConsumoRow | null>(null)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)

  const filtered = useMemo(() => filterByDates(registros, fechaDesde, fechaHasta), [registros, fechaDesde, fechaHasta])

  const editPayload = editing
    ? {
        id: editing.id,
        fecha: editing.fecha,
        entradas: editing.entradas.map((e) => ({
          trozoId: e.trozoId,
          cantidad: e.cantidad,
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
      'Cantidad trozos': r.total,
      'M³ JAS': parseFloat(r.mts3),
    }))
    const detalleRows: Record<string, string | number>[] = []
    filtered.forEach((r) => {
      r.entradas.forEach((e) => {
        detalleRows.push({
          Fecha: fmtFecha(r.fecha),
          Medida: e.trozo.medida ? `${e.trozo.medida}"` : '—',
          Cantidad: e.cantidad,
          'M³ JAS': parseFloat(e.mts3),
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
    let fileName = 'aserradero_consumo'
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Historial de consumo (m³ JAS)</h2>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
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
          ) : null}
          <ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />
          {canEdit ? (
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
          ) : null}
        </div>
      </div>

      <FilterBar>
        <FilterField label="Fecha inicial" htmlFor="asc-f1">
          <Input id="asc-f1" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="asc-f2">
          <Input
            id="asc-f2"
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

      {canEdit && isFormOpen && (
        <div className="dashboard-panel">
          <ConsumoForm
            trozos={trozos}
            registro={editPayload}
            onDone={() => {
              setIsFormOpen(false)
              setEditing(null)
            }}
          />
        </div>
      )}

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Cantidad de trozos</TableHead>
              <TableHead className="text-right">Volumen M³ JAS</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={4}>No hay registros de consumo.</TableEmptyRow>
            ) : (
              filtered.map((reg) => (
                <TableRow key={reg.id} className="border-border">
                  <TableCell className="font-medium">{fmtFecha(reg.fecha)}</TableCell>
                  <TableCell className="tabular-nums">{fmtEntero(reg.total)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3Jas(parseFloat(reg.mts3))}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <RowActions
                        onView={() => setViewing(reg)}
                        onEdit={
                          canEdit
                            ? () => {
                                setEditing(reg)
                                setIsFormOpen(true)
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                              }
                            : undefined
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

      <ResumenGrafico rows={filtered} principal={GRAFICO_MEDIDA} formato={fmtM3Jas} />

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Detalle consumo
              {viewing ? ` — ${fmtFecha(viewing.fecha)}` : ''}
            </DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medida</TableHead>
                    <TableHead className="text-right">Cantidad</TableHead>
                    <TableHead className="text-right">M³ JAS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewing.entradas.map((e) => (
                    <TableRow key={`${viewing.id}-${e.trozoId}`}>
                      <TableCell>{e.trozo.medida}&quot;</TableCell>
                      <TableCell className="text-right tabular-nums">{fmtEntero(e.cantidad)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmtM3Jas(parseFloat(e.mts3))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={maquinas}
        modulo="aserradero"
        editing={null}
      />
    </div>
  )
}
