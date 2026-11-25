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
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { MermaFormDialog } from '@/components/mermas/merma-form-dialog'
import { PaqueteEtiquetaDialog } from '@/components/aserrio/paquete-etiqueta-dialog'
import { RemanufacturaSectorProduccionForm } from '@/app/dashboard/remanufacturas/_components/remanufactura-sector-produccion-form'
import { formatDateCL, formatEtiquetaProduccionTimestamp, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { deleteRemanufactura } from '@/lib/actions/remanufactura'
import { useCanEdit } from '@/hooks/use-can-edit'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, Download, Eye, PackageX, Plus, QrCode, Trash2 } from 'lucide-react'
import {
  labelTurnoRemanufacturaProduccion,
  normalizeTurnoProduccionValue,
  type RemanufacturaSectorId,
} from '@/lib/remanufactura-sectors'
import type { RemanufacturaSectorProduccionRow } from '@/lib/types/remanufactura-rows'
import { toast } from 'sonner'

export type { RemanufacturaSectorProduccionRow }

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }

function filterByDates(rows: RemanufacturaSectorProduccionRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

function filterByProduct(rows: RemanufacturaSectorProduccionRow[], q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return rows
  return rows.filter((r) => (r.productoNombre || '').toLowerCase().includes(s))
}

export function RemanufacturaSectorProduccionView({
  sector,
  producciones,
  machines,
  listPath,
}: {
  sector: RemanufacturaSectorId
  producciones: RemanufacturaSectorProduccionRow[]
  machines: M[]
  listPath: string
}) {
  const router = useRouter()
  const canEdit = useCanEdit()
  const deleteRecord = useDeleteRecord()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [productoQ, setProductoQ] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editing, setEditing] = useState<RemanufacturaSectorProduccionRow | null>(null)
  const [viewing, setViewing] = useState<RemanufacturaSectorProduccionRow | null>(null)
  const [etiquetaOpen, setEtiquetaOpen] = useState<RemanufacturaSectorProduccionRow | null>(null)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)
  const [mermaOpen, setMermaOpen] = useState(false)

  const moduloTiempoMuerto = sector === 1 ? 'remanufactura-1' : 'remanufactura-2'

  const editPayload = editing
    ? {
        id: editing.id,
        fecha: editing.fecha,
        turno: normalizeTurnoProduccionValue(editing.turno),
        maquinaId: editing.maquinaId,
        productoId: editing.productoId,
        cantidad: editing.totalPiezas,
        numeroPaquetes: editing.numeroPaquetes,
      }
    : undefined

  const filtered = useMemo(() => {
    const byDate = filterByDates(producciones, fechaDesde, fechaHasta)
    return filterByProduct(byDate, productoQ)
  }, [producciones, fechaDesde, fechaHasta, productoQ])

  async function exportExcel() {
    if (filtered.length === 0) {
      toast('No hay datos para exportar')
      return
    }
    const rows = filtered.map((r) => ({
      Correlativo: r.correlativo ?? '—',
      Fecha: formatDateCL(r.fecha),
      Turno: labelTurnoRemanufacturaProduccion(r.turno),
      Máquina: r.maquina ?? '—',
      Producto: r.productoNombre ?? '—',
      'Total piezas': r.totalPiezas,
      Paquetes: r.numeroPaquetes ?? '—',
      'Piezas por paquete': r.piezasPorPaquete ?? '—',
      Diferencia: r.diferencia != null ? r.diferencia : '—',
      'Total m³': parseFloat(r.mts3),
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Producción')
    let fileName = `remanufactura_s${sector}_produccion`
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Historial de producción</h2>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <>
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setMermaOpen(true)}
                className="border-border"
                title="Registrar merma por máquina (mismo formulario que en Maestros)"
              >
                <PackageX className="mr-2 h-4 w-4" />
                Mermas
              </Button>
            </>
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
                setIsModalOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Registrar producción
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-[180px] flex-1 flex-col">
          <label className="mb-1 text-xs text-muted-foreground">Producto</label>
          <Input
            value={productoQ}
            onChange={(e) => setProductoQ(e.target.value)}
            placeholder="Filtrar por nombre de producto..."
          />
        </div>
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
        {(fechaDesde || fechaHasta !== getLocalDateISO() || productoQ.trim() !== '') && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFechaDesde('')
              setFechaHasta(getLocalDateISO())
              setProductoQ('')
            }}
          >
            Limpiar
          </Button>
        )}
        <div className="ml-auto text-xs text-muted-foreground">{filtered.length} registro(s)</div>
      </div>

      <div className="dashboard-table-shell overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="dashboard-table-header-row border-b">
              <TableHead className="min-w-[100px] text-xs font-semibold uppercase text-muted-foreground">
                Código
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Fecha</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Turno</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Máquina</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Producto</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Piezas</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Paq.</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-muted-foreground">m³</TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  No hay registros de producción.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-b border-border/60">
                  <TableCell className="font-mono text-xs">{r.correlativo ?? '—'}</TableCell>
                  <TableCell className="font-medium">{formatDateCL(r.fecha)}</TableCell>
                  <TableCell>{labelTurnoRemanufacturaProduccion(r.turno)}</TableCell>
                  <TableCell>{r.maquina ?? '—'}</TableCell>
                  <TableCell className="max-w-[220px] truncate" title={r.productoNombre ?? undefined}>
                    {r.productoNombre ?? '—'}
                  </TableCell>
                  <TableCell>{r.totalPiezas}</TableCell>
                  <TableCell>{r.numeroPaquetes ?? '—'}</TableCell>
                  <TableCell>{formatNumberChile(parseFloat(r.mts3), 4)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5"
                        onClick={() => setViewing(r)}
                      >
                        <Eye className="h-4 w-4" />
                        Ver
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5"
                        disabled={!r.paquete}
                        onClick={() => setEtiquetaOpen(r)}
                        title={r.paquete ? 'Etiqueta y QR' : 'Sin paquete generado'}
                      >
                        <QrCode className="h-4 w-4" />
                        Etiqueta
                      </Button>
                      {canEdit ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8"
                            onClick={() => {
                              setEditing(r)
                              setIsModalOpen(true)
                            }}
                          >
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 text-destructive"
                            onClick={() =>
                              void deleteRecord({
                                title: 'Eliminar registro de producción',
                                description:
                                  'Se eliminará este registro y sus datos asociados. Esta acción no se puede deshacer.',
                                action: () => deleteRemanufactura(r.id),
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={isModalOpen}
        onOpenChange={(o) => {
          setIsModalOpen(o)
          if (!o) setEditing(null)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar producción' : 'Nueva producción'}</DialogTitle>
          </DialogHeader>
          <RemanufacturaSectorProduccionForm
            key={editing?.id ?? 'new'}
            sector={sector}
            machines={machines}
            registro={editPayload}
            variant="modal"
            listPath={listPath}
            onSaved={() => {
              setIsModalOpen(false)
              setEditing(null)
              router.refresh()
            }}
            onCancel={() => {
              setIsModalOpen(false)
              setEditing(null)
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalle producción</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">Código:</span> {viewing.correlativo ?? '—'}
              </p>
              <p>
                <span className="text-muted-foreground">Producto:</span> {viewing.productoNombre ?? '—'}
              </p>
              <p>
                <span className="text-muted-foreground">Piezas:</span> {viewing.totalPiezas}
              </p>
              <p>
                <span className="text-muted-foreground">m³:</span>{' '}
                {formatNumberChile(parseFloat(viewing.mts3), 4)}
              </p>
              {viewing.paquete && (
                <p className="break-all font-mono text-xs">{viewing.paquete.codigoQr}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {etiquetaOpen?.paquete && (
        <PaqueteEtiquetaDialog
          open={!!etiquetaOpen}
          onOpenChange={(o) => !o && setEtiquetaOpen(null)}
          codigoQr={etiquetaOpen.paquete.codigoQr}
          etiqueta={etiquetaOpen.paquete.etiqueta}
          cantidadPiezas={etiquetaOpen.paquete.cantidadPiezas}
          fechaProduccion={formatEtiquetaProduccionTimestamp(
            etiquetaOpen.paquete.fecha ?? etiquetaOpen.fecha,
            etiquetaOpen.paquete.hora
          )}
          maquinaNombre={etiquetaOpen.maquina}
          productoNombre={etiquetaOpen.productoNombre}
          m3={etiquetaOpen.mts3}
        />
      )}

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={machines}
        modulo={moduloTiempoMuerto}
        editing={null}
      />

      <MermaFormDialog
        open={mermaOpen}
        onOpenChange={setMermaOpen}
        maquinas={machines}
        modulo={moduloTiempoMuerto}
        editing={null}
      />
    </div>
  )
}
