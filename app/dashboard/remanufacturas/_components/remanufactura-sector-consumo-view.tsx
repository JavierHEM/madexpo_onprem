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
import { RemanufacturaManualConsumoForm } from '@/app/dashboard/remanufacturas/_components/remanufactura-manual-consumo-form'
import { RemanufacturaConsumoForm } from '@/app/dashboard/remanufacturas/consumo/remanufactura-consumo-form'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { deleteRemanufactura } from '@/lib/actions/remanufactura'
import { useRouter } from 'next/navigation'
import { Download, Plus } from 'lucide-react'
import type { RemanufacturaSectorId } from '@/lib/remanufactura-sectors'
import type { RemanufacturaSectorConsumoRow } from '@/lib/types/remanufactura-rows'
import { toast } from 'sonner'

export type { RemanufacturaSectorConsumoRow }

function filterByDates(rows: RemanufacturaSectorConsumoRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

export function RemanufacturaSectorConsumoView({
  sector,
  machines,
  productos,
  registros,
  listPath,
}: {
  sector: RemanufacturaSectorId
  machines: { id: string; nombre: string; sector: string | null; codigo: string | null }[]
  productos: {
    id: string
    nombre: string
    mts3: string
    piezasPorPaquete: number | null
    subcategoriaNombre: string | null
  }[]
  registros: RemanufacturaSectorConsumoRow[]
  listPath: string
}) {
  const router = useRouter()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [panel, setPanel] = useState<'closed' | 'manual' | 'qr'>('closed')
  const [editing, setEditing] = useState<RemanufacturaSectorConsumoRow | null>(null)
  const [viewing, setViewing] = useState<RemanufacturaSectorConsumoRow | null>(null)

  const filtered = useMemo(
    () => filterByDates(registros, fechaDesde, fechaHasta),
    [registros, fechaDesde, fechaHasta]
  )

  const editManual = editing && editing.modo === 'manual'
  const editQr = editing && editing.modo === 'qr'

  const editPayloadManual = editManual
    ? {
        id: editing.id,
        fecha: editing.fecha,
        turno: editing.turno || '1',
        maquinaId: editing.maquinaId,
        productoId: editing.productoId || productos.find((p) => p.nombre === editing.productoNombre)?.id || '',
        cantidadPiezas: editing.totalPiezas,
        numeroPaquetes: editing.numeroPaquetes,
        observaciones: editing.observaciones,
      }
    : undefined

  const editPayloadQr =
    editQr && editing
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
      Correlativo: r.correlativo ?? '—',
      Fecha: formatDateCL(r.fecha),
      Turno: r.turno ?? '—',
      Máquina: r.maquinaNombre ?? '—',
      Modo: r.modo === 'manual' ? 'Producto' : 'QR aserradero',
      Producto: r.productoNombre ?? '—',
      Piezas: r.totalPiezas,
      Paquetes: r.numeroPaquetes ?? '—',
      'M³': parseFloat(r.mts3),
    }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(historialRows), 'Consumo')
    let fileName = `remanufactura_s${sector}_consumo`
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  function closeForm() {
    setPanel('closed')
    setEditing(null)
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Historial de consumo</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={exportExcel}
          >
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button
            type="button"
            variant={panel === 'manual' ? 'secondary' : 'outline'}
            onClick={() => {
              setEditing(null)
              setPanel((p) => (p === 'manual' ? 'closed' : 'manual'))
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            {panel === 'manual' ? 'Ocultar' : 'Consumo por producto'}
          </Button>
          <Button
            type="button"
            variant={panel === 'qr' ? 'secondary' : 'outline'}
            onClick={() => {
              setEditing(null)
              setPanel((p) => (p === 'qr' ? 'closed' : 'qr'))
            }}
          >
            QR paquetes aserradero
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

      {panel === 'manual' && (
        <div className="dashboard-panel">
          <RemanufacturaManualConsumoForm
            sector={sector}
            machines={machines}
            productos={productos}
            registro={editManual ? editPayloadManual : undefined}
            listPath={listPath}
            onSaved={closeForm}
            onCancel={() => {
              setPanel('closed')
              setEditing(null)
            }}
          />
        </div>
      )}

      {panel === 'qr' && (
        <div className="dashboard-panel">
          <RemanufacturaConsumoForm
            machines={machines}
            sector={sector}
            registro={editQr ? editPayloadQr : undefined}
            onDone={closeForm}
          />
        </div>
      )}

      <div className="dashboard-table-shell overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="dashboard-table-header-row">
              <TableHead className="min-w-[100px] font-semibold text-foreground">Código</TableHead>
              <TableHead className="font-semibold text-foreground">Fecha</TableHead>
              <TableHead className="font-semibold text-foreground">Turno</TableHead>
              <TableHead className="font-semibold text-foreground">Máquina</TableHead>
              <TableHead className="font-semibold text-foreground">Producto / modo</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Piezas</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Paq.</TableHead>
              <TableHead className="text-right font-semibold text-foreground">M³</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  No hay registros de consumo.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((reg) => (
                <TableRow key={reg.id} className="border-border">
                  <TableCell className="font-mono text-xs">{reg.correlativo ?? '—'}</TableCell>
                  <TableCell className="font-medium">{formatDateCL(reg.fecha)}</TableCell>
                  <TableCell>{reg.turno ?? '—'}</TableCell>
                  <TableCell>{reg.maquinaNombre ?? '—'}</TableCell>
                  <TableCell className="max-w-[200px] truncate text-sm" title={reg.productoNombre ?? undefined}>
                    {reg.modo === 'qr' ? 'QR aserradero' : (reg.productoNombre ?? '—')}
                  </TableCell>
                  <TableCell className="text-right">{reg.totalPiezas}</TableCell>
                  <TableCell className="text-right">{reg.numeroPaquetes ?? '—'}</TableCell>
                  <TableCell className="text-right">{formatNumberChile(parseFloat(reg.mts3), 4)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5"
                        onClick={() => setViewing(reg)}
                      >
                        Ver
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7"
                        onClick={() => {
                          setEditing(reg)
                          setPanel(reg.modo === 'qr' ? 'qr' : 'manual')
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
              Detalle consumo
              {viewing ? ` — ${viewing.correlativo ?? viewing.id}` : ''}
            </DialogTitle>
          </DialogHeader>
          {viewing &&
            (viewing.modo === 'manual' ? (
              <div className="space-y-2 text-sm">
                <p>
                  <span className="text-muted-foreground">Producto:</span> {viewing.productoNombre ?? '—'}
                </p>
                <p>
                  <span className="text-muted-foreground">Piezas:</span> {viewing.totalPiezas}
                </p>
                <p>
                  <span className="text-muted-foreground">M³:</span>{' '}
                  {formatNumberChile(parseFloat(viewing.mts3), 4)}
                </p>
              </div>
            ) : (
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
            ))}
        </DialogContent>
      </Dialog>
    </div>
  )
}
