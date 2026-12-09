'use client'

import { useMemo, useState } from 'react'
import { ExportButtons, FilterBar, FilterField, TableEmptyRow, TableShell, RowActions, ResumenGrafico, type SerieGrafico } from '@/components/app'
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PaqueteEtiquetaDialog } from '@/components/aserrio/paquete-etiqueta-dialog'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { MermaFormDialog } from '@/components/mermas/merma-form-dialog'
import { ProduccionForm } from '../produccion-form'
import { formatEtiquetaProduccionTimestamp, getLocalDateISO } from '@/lib/date'
import { labelTurnoAserraderoProduccion } from '@/lib/format'
import { disableAserrioPaquete } from '@/lib/actions/aserrio'
import { useConfirmAction } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, PackageX, Plus, QrCode, Trash2 } from 'lucide-react'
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

type M = {
  id: string
  nombre: string
  sector: string | null
  codigo: string | null
}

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


const GRAFICO_MAQUINA: SerieGrafico<ProduccionRow> = {
  title: 'm³ producidos por máquina',
  description: 'Período filtrado.',
  clave: (r) => r.maquina,
  valor: (r) => parseFloat(r.mts3),
}
const GRAFICO_PRODUCTO: SerieGrafico<ProduccionRow> = {
  title: 'Productos con más m³',
  description: 'Período filtrado.',
  clave: (r) => r.productoNombre,
  valor: (r) => parseFloat(r.mts3),
}

export function AserrioProduccionView({ producciones, machines }: { producciones: ProduccionRow[]; machines: M[] }) {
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
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    const rows = filtered.map((r) => ({
      Fecha: fmtFecha(r.fecha),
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
          <ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />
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

      <FilterBar>
        <FilterField label="Producto" htmlFor="asp-f1">
          <Input
            id="asp-f1"
            value={productoQ}
            onChange={(e) => setProductoQ(e.target.value)}
            placeholder="Filtrar por nombre de producto..."
          />
        </FilterField>
        <FilterField label="Fecha inicial" htmlFor="asp-f2">
          <Input id="asp-f2" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="asp-f3">
          <Input
            id="asp-f3"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            min={fechaDesde || undefined}
          />
        </FilterField>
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
        <div className="ml-auto text-xs text-muted-foreground">{fmtEntero(filtered.length)} registro(s)</div>
      </FilterBar>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Turno</TableHead>
              <TableHead>Máquina</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Total piezas</TableHead>
              <TableHead>Piezas por paquete</TableHead>
              <TableHead>Diferencia</TableHead>
              <TableHead className="text-right">Total m³</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={9}>No hay registros de producción.</TableEmptyRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-b border-border/60">
                  <TableCell className="font-medium">{fmtFecha(r.fecha)}</TableCell>
                  <TableCell>{labelTurnoAserraderoProduccion(r.turno)}</TableCell>
                  <TableCell>{r.maquina ?? '—'}</TableCell>
                  <TableCell className="max-w-[220px] truncate" title={r.productoNombre ?? undefined}>
                    {r.productoNombre ?? '—'}
                  </TableCell>
                  <TableCell className="tabular-nums">{fmtEntero(r.totalPiezas)}</TableCell>
                  <TableCell>{r.piezasPorPaquete != null ? r.piezasPorPaquete : '—'}</TableCell>
                  <TableCell>{r.piezasPorPaquete != null ? r.diferencia : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(r.mts3))}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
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
                        className="h-8 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                      <RowActions onView={() => setViewing(r)} />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <ResumenGrafico rows={filtered} principal={GRAFICO_MAQUINA} secundaria={GRAFICO_PRODUCTO} formato={fmtM3} />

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
                  <p className="text-sm font-medium">{fmtFecha(viewing.fecha)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Turno</p>
                  <p className="text-sm font-medium">{labelTurnoAserraderoProduccion(viewing.turno)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Máquina</p>
                  <p className="text-sm font-medium">{viewing.maquina ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Total piezas</p>
                  <p className="text-sm font-medium">{fmtEntero(viewing.totalPiezas)}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-muted-foreground">Total m³</p>
                  <p className="text-sm font-medium">{fmtM3(parseFloat(viewing.mts3))}</p>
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
                          <TableCell className="text-sm">{fmtEntero(line.cantidad)}</TableCell>
                          <TableCell className="text-right text-sm">{fmtM3(parseFloat(line.mts3))}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{line.motivo ?? '—'}</TableCell>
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
