'use client'

import { useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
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
import { RemanufacturaConsumoForm } from './remanufactura-consumo-form'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { deleteRemanufactura } from '@/lib/actions/remanufactura'
import { useRouter } from 'next/navigation'
import { Download, Plus } from 'lucide-react'
import { toast } from 'sonner'

export type RemanufacturaConsumoRow = {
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

function filterByDates(rows: RemanufacturaConsumoRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

export function RemanufacturaConsumoView({
  machines,
  registros,
}: {
  machines: { id: string; nombre: string; sector: string | null; codigo: string | null }[]
  registros: RemanufacturaConsumoRow[]
}) {
  const router = useRouter()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<RemanufacturaConsumoRow | null>(null)
  const [viewing, setViewing] = useState<RemanufacturaConsumoRow | null>(null)

  const filtered = useMemo(
    () => filterByDates(registros, fechaDesde, fechaHasta),
    [registros, fechaDesde, fechaHasta]
  )

  const editPayload = editing
    ? {
        id: editing.id,
        fecha: editing.fecha,
        maquinaId: editing.maquinaId || machines[0]?.id || '',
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

  function exportExcel() {
    if (filtered.length === 0) {
      toast('No hay datos para exportar')
      return
    }
    const historialRows = filtered.map((r) => ({
      Fecha: formatDateCL(r.fecha),
      Máquina: r.maquinaNombre ?? '—',
      'Piezas total': r.totalPiezas,
      'M³': parseFloat(r.mts3),
    }))
    const detalleRows: Record<string, string | number>[] = []
    filtered.forEach((r) => {
      r.entradas.forEach((e) => {
        detalleRows.push({
          Fecha: formatDateCL(r.fecha),
          Código: e.paquete.codigoQr,
          Etiqueta: e.paquete.etiqueta,
          Piezas: e.cantidad,
          'M³': parseFloat(e.mts3),
        })
      })
    })
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(historialRows), 'Historial')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detalleRows), 'Detalle')
    let fileName = 'remanufactura_consumo'
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Historial de consumo (remanufacturas)</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={exportExcel}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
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

      {isFormOpen && (
        <div className="dashboard-panel">
          <RemanufacturaConsumoForm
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

      <div className="dashboard-table-shell">
        <Table>
          <TableHeader>
            <TableRow className="dashboard-table-header-row">
              <TableHead className="font-semibold text-foreground">Fecha</TableHead>
              <TableHead className="font-semibold text-foreground">Máquina</TableHead>
              <TableHead className="font-semibold text-foreground">Piezas</TableHead>
              <TableHead className="text-right font-semibold text-foreground">M³</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  No hay registros de consumo.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((reg) => (
                <TableRow key={reg.id} className="border-border">
                  <TableCell className="font-medium">{formatDateCL(reg.fecha)}</TableCell>
                  <TableCell>{reg.maquinaNombre ?? '—'}</TableCell>
                  <TableCell>{reg.totalPiezas}</TableCell>
                  <TableCell className="text-right">{formatNumberChile(parseFloat(reg.mts3), 4)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5"
                        onClick={() => setViewing(reg)}
                      >
                        Ver detalle
                      </Button>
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
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-destructive hover:text-destructive"
                        onClick={async () => {
                          if (!confirm('¿Eliminar este registro?')) return
                          try {
                            await deleteRemanufactura(reg.id)
                            router.refresh()
                          } catch {
                            toast.error('No se puede eliminar.')
                          }
                        }}
                      >
                        Eliminar
                      </Button>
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
              Detalle consumo remanufacturas
              {viewing ? ` — ${formatDateCL(viewing.fecha)}` : ''}
            </DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead className="text-right">Piezas</TableHead>
                    <TableHead className="text-right">M³</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewing.entradas.map((e) => (
                    <TableRow key={`${viewing.id}-${e.aserrioPaqueteId}`}>
                      <TableCell>
                        <span className="font-mono text-xs">{e.paquete.codigoQr}</span>
                        <br />
                        <span className="text-sm text-muted-foreground">{e.paquete.etiqueta}</span>
                      </TableCell>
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
    </div>
  )
}
