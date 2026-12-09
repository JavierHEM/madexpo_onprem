'use client'

import { useMemo, useState } from 'react'
import { ExportButtons, FilterBar, FilterField, TableEmptyRow, TableShell, RowActions, ResumenGrafico, type SerieGrafico } from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PaqueteEtiquetaDialog } from '@/components/aserrio/paquete-etiqueta-dialog'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { MermaFormDialog } from '@/components/mermas/merma-form-dialog'
import { ReaserrioProduccionForm } from './reaserrio-produccion-form'
import { formatEtiquetaProduccionTimestamp, getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import { deleteReaserrio } from '@/lib/actions/reaserrio'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, PackageX, Plus, QrCode } from 'lucide-react'
import { toast } from 'sonner'

export type ReaserrioProduccionRow = {
  id: string
  fecha: string
  mts3: string
  maquinaId: string | null
  maquina: string | null
  productoId: string | null
  productoNombre: string | null
  piezasPorPaquete: number | null
  totalPiezas: number
  diferencia: number | null
  paqueteId: string | null
  paquete: {
    codigoQr: string
    etiqueta: string
    cantidadPiezas: number
    fecha?: string | null
    hora?: string | null
    estado?: string | null
  } | null
}

type M = {
  id: string
  nombre: string
  sector: string | null
  codigo: string | null
}

function filterByDates(rows: ReaserrioProduccionRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fecha.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

function filterByProduct(rows: ReaserrioProduccionRow[], q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return rows
  return rows.filter((r) => (r.productoNombre || '').toLowerCase().includes(s))
}


const GRAFICO_MAQUINA: SerieGrafico<ReaserrioProduccionRow> = {
  title: 'm³ producidos por máquina',
  description: 'Período filtrado.',
  clave: (r) => r.maquina,
  valor: (r) => parseFloat(r.mts3),
}
const GRAFICO_PRODUCTO: SerieGrafico<ReaserrioProduccionRow> = {
  title: 'Productos con más m³',
  description: 'Período filtrado.',
  clave: (r) => r.productoNombre,
  valor: (r) => parseFloat(r.mts3),
}

export function ReaserrioProduccionView({
  producciones,
  machines,
}: {
  producciones: ReaserrioProduccionRow[]
  machines: M[]
}) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [productoQ, setProductoQ] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editing, setEditing] = useState<ReaserrioProduccionRow | null>(null)
  const [viewing, setViewing] = useState<ReaserrioProduccionRow | null>(null)
  const [etiquetaOpen, setEtiquetaOpen] = useState<ReaserrioProduccionRow | null>(null)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)
  const [mermaOpen, setMermaOpen] = useState(false)

  const editPayload = editing
    ? {
        id: editing.id,
        fecha: editing.fecha,
        maquinaId: editing.maquinaId,
        productoId: editing.productoId,
        cantidad: editing.totalPiezas,
      }
    : undefined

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
    let fileName = 're_aserradero_produccion'
    if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
    fileName += '.xlsx'
    XLSX.writeFile(wb, fileName)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Producción re-aserrío (m³)</h2>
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
            onClick={() => {
              setEditing(null)
              setIsModalOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Registrar producción
          </Button>
        </div>
      </div>

      <FilterBar>
        <FilterField label="Producto" htmlFor="rep-f1">
          <Input
            id="rep-f1"
            value={productoQ}
            onChange={(e) => setProductoQ(e.target.value)}
            placeholder="Filtrar por nombre de producto..."
          />
        </FilterField>
        <FilterField label="Fecha inicial" htmlFor="rep-f2">
          <Input id="rep-f2" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="rep-f3">
          <Input
            id="rep-f3"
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
              <TableHead>Máquina</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Piezas</TableHead>
              <TableHead>m³</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={6}>No hay registros de producción.</TableEmptyRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-b border-border/60">
                  <TableCell className="font-medium">{fmtFecha(r.fecha)}</TableCell>
                  <TableCell>{r.maquina ?? '—'}</TableCell>
                  <TableCell className="max-w-[220px] truncate" title={r.productoNombre ?? undefined}>
                    {r.productoNombre ?? '—'}
                  </TableCell>
                  <TableCell className="tabular-nums">{fmtEntero(r.totalPiezas)}</TableCell>
                  <TableCell className="tabular-nums">{fmtM3(parseFloat(r.mts3))}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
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
                      <RowActions
                        onView={() => setViewing(r)}
                        onEdit={() => {
                          setEditing(r)
                          setIsModalOpen(true)
                        }}
                        onDelete={() =>
                          void deleteRecord({
                            title: 'Eliminar registro de producción',
                            description:
                              'Se eliminará este registro y sus datos asociados. Esta acción no se puede deshacer.',
                            action: () => deleteReaserrio(r.id),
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

      <ResumenGrafico rows={filtered} principal={GRAFICO_MAQUINA} secundaria={GRAFICO_PRODUCTO} formato={fmtM3} />

      <Dialog
        open={isModalOpen}
        onOpenChange={(o) => {
          setIsModalOpen(o)
          if (!o) setEditing(null)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar producción' : 'Nueva producción re-aserrío'}</DialogTitle>
          </DialogHeader>
          <ReaserrioProduccionForm
            key={editing?.id ?? 'new'}
            machines={machines}
            registro={editPayload}
            variant="modal"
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
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="shrink-0 border-b px-6 py-4">
            <DialogTitle>Detalle de producción — re-aserrío</DialogTitle>
            {viewing && (
              <p className="text-sm text-muted-foreground">
                Registro del {fmtFecha(viewing.fecha)}
                {viewing.maquina ? ` · ${viewing.maquina}` : ''}
              </p>
            )}
          </DialogHeader>
          {viewing && (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Fecha</dt>
                  <dd className="mt-0.5 text-sm font-medium">{fmtFecha(viewing.fecha)}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Máquina</dt>
                  <dd className="mt-0.5 text-sm font-medium">{viewing.maquina ?? '—'}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5 sm:col-span-2 lg:col-span-1">
                  <dt className="text-xs font-medium text-muted-foreground">Producto</dt>
                  <dd className="mt-0.5 text-sm font-medium leading-snug">{viewing.productoNombre ?? '—'}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Piezas producidas</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{fmtEntero(viewing.totalPiezas)}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Total m³</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{fmtM3(parseFloat(viewing.mts3))}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Piezas por paquete</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{fmtEntero(viewing.piezasPorPaquete)}</dd>
                </div>
                {viewing.piezasPorPaquete != null && (
                  <div
                    className={`rounded-lg border px-3 py-2.5 sm:col-span-2 lg:col-span-3 ${
                      viewing.diferencia != null && viewing.diferencia !== 0
                        ? 'border-warning/30 bg-warning/10'
                        : 'bg-muted/30'
                    }`}
                  >
                    <dt className="text-xs font-medium text-muted-foreground">
                      Diferencia (piezas por paquete − producidas)
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium tabular-nums">
                      {viewing.diferencia != null ? viewing.diferencia : '—'}
                      {viewing.diferencia != null && viewing.diferencia !== 0 && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          El paquete no está completo según el maestro de producto.
                        </span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Paquete de salida {viewing.paquete ? '' : '(no generado)'}
                  </h3>
                  {viewing.paquete && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      onClick={() => {
                        setEtiquetaOpen(viewing)
                      }}
                    >
                      <QrCode className="h-4 w-4" />
                      Ver etiqueta y QR
                    </Button>
                  )}
                </div>
                {viewing.paquete ? (
                  <TableShell>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10 text-center font-semibold text-foreground">#</TableHead>
                          <TableHead className="min-w-[160px] font-semibold text-foreground">Código QR</TableHead>
                          <TableHead className="min-w-[220px] font-semibold text-foreground">Etiqueta</TableHead>
                          <TableHead className="w-24 text-right font-semibold text-foreground">Piezas</TableHead>
                          <TableHead className="w-28 text-right font-semibold text-foreground">m³</TableHead>
                          <TableHead className="w-24 font-semibold text-foreground">Estado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell className="text-center text-muted-foreground tabular-nums">1</TableCell>
                          <TableCell className="font-mono text-xs leading-relaxed">
                            {viewing.paquete.codigoQr}
                          </TableCell>
                          <TableCell className="max-w-[320px] text-sm leading-snug text-muted-foreground">
                            <span className="line-clamp-4 break-words" title={viewing.paquete.etiqueta}>
                              {viewing.paquete.etiqueta}
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{viewing.paquete.cantidadPiezas}</TableCell>
                          <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(viewing.mts3))}</TableCell>
                          <TableCell>
                            {viewing.paquete.estado === 'inactivo' ? (
                              <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                                Inactivo
                              </span>
                            ) : (
                              <span className="inline-flex rounded-md bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
                                Activo
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-t-2 bg-muted/40 font-medium hover:bg-muted/40">
                          <TableCell colSpan={3} className="text-right text-sm">
                            Totales
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{fmtEntero(viewing.totalPiezas)}</TableCell>
                          <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(viewing.mts3))}</TableCell>
                          <TableCell />
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableShell>
                ) : (
                  <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                    Este registro no generó paquete con QR. Suele ocurrir cuando el producto no define piezas por
                    paquete o la cantidad supera ese límite.
                  </p>
                )}
              </div>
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
        modulo="reaserrio"
        editing={null}
      />

      <MermaFormDialog
        open={mermaOpen}
        onOpenChange={setMermaOpen}
        maquinas={machines}
        modulo="reaserrio"
        editing={null}
      />
    </div>
  )
}
