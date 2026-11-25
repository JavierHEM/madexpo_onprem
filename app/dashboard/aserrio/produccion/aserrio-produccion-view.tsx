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
import { PaqueteEtiquetaDialog } from '@/components/aserrio/paquete-etiqueta-dialog'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { MermaFormDialog } from '@/components/mermas/merma-form-dialog'
import { ProduccionForm } from '../produccion-form'
import { formatDateCL, formatEtiquetaProduccionTimestamp, getLocalDateISO } from '@/lib/date'
import { formatNumberChile, labelTurnoAserraderoProduccion } from '@/lib/format'
import { disableAserrioPaquete } from '@/lib/actions/aserrio'
import { useConfirmAction } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, Download, Eye, PackageX, Plus, QrCode, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

export type ProduccionRow = {
  id: string
  fecha: string
  mts3: string
  maquina: string | null
  turno: string | null
  productoNombre: string | null
  piezasPorPaquete: number | null
  totalPiezas: number
  diferencia: number | null
  paqueteId: string | null
  paqueteEstado: string | null
  paquete: {
    codigoQr: string
    etiqueta: string
    cantidadPiezas: number
    fecha?: string | null
    hora?: string | null
  } | null
  lineas: {
    producto: string
    cantidad: number
    mts3: string
    motivo: string | null
  }[]
}

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }

function filterByDates(rows: ProduccionRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

function filterByProduct(rows: ProduccionRow[], q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return rows
  return rows.filter((r) => (r.productoNombre || '').toLowerCase().includes(s))
}

export function AserrioProduccionView({
  producciones,
  machines,
}: {
  producciones: ProduccionRow[]
  machines: M[]
}) {
  const router = useRouter()
  const confirmAction = useConfirmAction()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [productoQ, setProductoQ] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [viewing, setViewing] = useState<ProduccionRow | null>(null)
  const [etiquetaOpen, setEtiquetaOpen] = useState<ProduccionRow | null>(null)
  const [etiquetaLoading, setEtiquetaLoading] = useState(false)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)
  const [mermaOpen, setMermaOpen] = useState(false)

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
      Fecha: formatDateCL(r.fecha),
      Turno: labelTurnoAserraderoProduccion(r.turno),
      Máquina: r.maquina ?? '—',
      Producto: r.productoNombre ?? '—',
      'Total piezas': r.totalPiezas,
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
    let fileName = 'aserradero_produccion'
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  async function onDeshabilitarPaquete(reg: ProduccionRow) {
    if (!reg.paqueteId) return
    await confirmAction({
      title: 'Deshabilitar código QR',
      description:
        'El QR dejará de ser válido en el sistema (como al pegar una etiqueta nueva). No se borra el historial del registro. La misma regla aplica a paquetes de cualquier sector.',
      confirmLabel: 'Deshabilitar QR',
      variant: 'warning',
      successMessage: 'Paquete deshabilitado correctamente.',
      onSuccess: () => {
        setEtiquetaOpen(null)
        router.refresh()
      },
      action: async () => {
        setEtiquetaLoading(true)
        try {
          await disableAserrioPaquete(reg.paqueteId!)
        } finally {
          setEtiquetaLoading(false)
        }
      },
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Producción de aserradero (m³)</h2>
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
            onClick={() => setIsModalOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="mr-2 h-4 w-4" />
            Registrar producción
          </Button>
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
        {(fechaDesde ||
          fechaHasta !== getLocalDateISO() ||
          productoQ.trim() !== '') && (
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

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="border-b bg-muted/50 hover:bg-muted/50">
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">Fecha</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">Turno</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">Máquina</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">Producto</TableHead>
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">
                Total piezas
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">
                Piezas por paquete
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase text-foreground/70">Diferencia</TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase text-foreground/70">
                Total m³
              </TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase text-foreground/70">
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
                  <TableCell className="font-medium">{formatDateCL(r.fecha)}</TableCell>
                  <TableCell>{labelTurnoAserraderoProduccion(r.turno)}</TableCell>
                  <TableCell>{r.maquina ?? '—'}</TableCell>
                  <TableCell className="max-w-[220px] truncate" title={r.productoNombre ?? undefined}>
                    {r.productoNombre ?? '—'}
                  </TableCell>
                  <TableCell>{r.totalPiezas}</TableCell>
                  <TableCell>{r.piezasPorPaquete != null ? r.piezasPorPaquete : '—'}</TableCell>
                  <TableCell>
                    {r.piezasPorPaquete != null ? r.diferencia : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatNumberChile(parseFloat(r.mts3), 4)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                        onClick={() => setViewing(r)}
                        title="Ver detalle del registro"
                      >
                        <Eye className="h-4 w-4" />
                        Ver
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5"
                        disabled={!r.paqueteId || etiquetaLoading}
                        title={
                          r.paqueteId
                            ? 'Ver etiqueta y código QR del paquete'
                            : 'Este registro no tiene paquete generado'
                        }
                        onClick={() => setEtiquetaOpen(r)}
                      >
                        <QrCode className="h-4 w-4" />
                        Etiqueta
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                        disabled={!r.paqueteId || etiquetaLoading || r.paqueteEstado === 'inactivo'}
                        title={
                          !r.paqueteId
                            ? 'Este registro no tiene paquete generado'
                            : r.paqueteEstado === 'inactivo'
                              ? 'El paquete ya está deshabilitado'
                              : 'Deshabilitar paquete (permitir generar uno nuevo)'
                        }
                        onClick={() => onDeshabilitarPaquete(r)}
                      >
                        <Trash2 className="h-4 w-4" />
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

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar producción</DialogTitle>
          </DialogHeader>
          <ProduccionForm
            machines={machines}
            variant="modal"
            onSaved={() => {
              setIsModalOpen(false)
              router.refresh()
            }}
            onCancel={() => setIsModalOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Detalle del registro de producción</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Fecha</p>
                  <p className="text-sm font-medium">{formatDateCL(viewing.fecha)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Turno</p>
                  <p className="text-sm font-medium">
                    {labelTurnoAserraderoProduccion(viewing.turno)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Máquina</p>
                  <p className="text-sm font-medium">{viewing.maquina ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Total piezas</p>
                  <p className="text-sm font-medium">{viewing.totalPiezas}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-muted-foreground">Total m³</p>
                  <p className="text-sm font-medium">
                    {formatNumberChile(parseFloat(viewing.mts3), 4)}
                  </p>
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">Líneas de detalle</p>
                <div className="rounded-md border bg-muted/20 overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b bg-muted/40">
                        <TableHead className="text-xs">Producto</TableHead>
                        <TableHead className="text-xs">Cantidad</TableHead>
                        <TableHead className="text-right text-xs">m³</TableHead>
                        <TableHead className="text-xs">Motivo</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {viewing.lineas.map((line, i) => (
                        <TableRow key={`${viewing.id}-l-${i}`}>
                          <TableCell className="text-sm">{line.producto}</TableCell>
                          <TableCell className="text-sm">{line.cantidad}</TableCell>
                          <TableCell className="text-right text-sm">
                            {formatNumberChile(parseFloat(line.mts3), 4)}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {line.motivo ?? '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <PaqueteEtiquetaDialog
        open={!!etiquetaOpen}
        onOpenChange={(o) => !o && setEtiquetaOpen(null)}
        codigoQr={etiquetaOpen?.paquete?.codigoQr ?? ''}
        etiqueta={etiquetaOpen?.paquete?.etiqueta ?? ''}
        cantidadPiezas={etiquetaOpen?.paquete?.cantidadPiezas ?? 0}
        fechaProduccion={
          etiquetaOpen?.paquete
            ? formatEtiquetaProduccionTimestamp(
                etiquetaOpen.paquete.fecha ?? etiquetaOpen.fecha,
                etiquetaOpen.paquete.hora
              )
            : null
        }
        maquinaNombre={etiquetaOpen?.maquina}
        productoNombre={etiquetaOpen?.productoNombre}
        m3={etiquetaOpen?.mts3}
      />

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={machines}
        modulo="aserradero"
        editing={null}
      />

      <MermaFormDialog
        open={mermaOpen}
        onOpenChange={setMermaOpen}
        maquinas={machines}
        modulo="aserradero"
        editing={null}
      />
    </div>
  )
}
