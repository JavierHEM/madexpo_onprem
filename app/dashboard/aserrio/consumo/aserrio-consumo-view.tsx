'use client'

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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ConsumoForm } from '../consumo-form'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { useCanEdit } from '@/hooks/use-can-edit'
import { Clock, Download, Plus } from 'lucide-react'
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

  const filtered = useMemo(
    () => filterByDates(registros, fechaDesde, fechaHasta),
    [registros, fechaDesde, fechaHasta]
  )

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
      toast('No hay datos para exportar')
      return
    }
    const historialRows = filtered.map((r) => ({
      Fecha: formatDateCL(r.fecha),
      'Cantidad trozos': r.total,
      'M³ JAS': parseFloat(r.mts3),
    }))
    const detalleRows: Record<string, string | number>[] = []
    filtered.forEach((r) => {
      r.entradas.forEach((e) => {
        detalleRows.push({
          Fecha: formatDateCL(r.fecha),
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
        <h2 className="text-lg font-semibold text-foreground">Historial de consumo (M³ JAS)</h2>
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
          <Button type="button" variant="outline" onClick={exportExcel}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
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

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col">
          <label className="mb-1 text-xs text-muted-foreground">Fecha desde</label>
          <Input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="w-40"
          />
        </div>
        <div className="flex flex-col">
          <label className="mb-1 text-xs text-muted-foreground">Fecha hasta</label>
          <Input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="w-40"
            min={fechaDesde || undefined}
          />
        </div>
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
        <div className="ml-auto text-xs text-muted-foreground">{filtered.length} registro(s)</div>
      </div>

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

      <div className="dashboard-table-shell">
        <Table>
          <TableHeader>
            <TableRow className="dashboard-table-header-row">
              <TableHead className="font-semibold text-foreground">Fecha</TableHead>
              <TableHead className="font-semibold text-foreground">Cantidad de trozos</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Volumen M³ JAS</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  No hay registros de consumo.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((reg) => (
                <TableRow key={reg.id} className="border-border">
                  <TableCell className="font-medium">{formatDateCL(reg.fecha)}</TableCell>
                  <TableCell>{reg.total}</TableCell>
                  <TableCell className="text-right">
                    {formatNumberChile(parseFloat(reg.mts3), 4)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                        onClick={() => setViewing(reg)}
                      >
                        Ver detalle
                      </Button>
                      {canEdit ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-muted-foreground opacity-80 hover:opacity-100"
                          onClick={() => {
                            setEditing(reg)
                            setIsFormOpen(true)
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}
                        >
                          Editar
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Detalle consumo
              {viewing ? ` — ${formatDateCL(viewing.fecha)}` : ''}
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
                      <TableCell className="text-right">{e.cantidad}</TableCell>
                      <TableCell className="text-right">{formatNumberChile(parseFloat(e.mts3), 4)}</TableCell>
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
