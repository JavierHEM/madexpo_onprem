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
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { PaqueteEtiquetaCell } from '@/components/paquetes/paquete-etiqueta-cell'
import { RemanufacturaManualConsumoForm } from '@/app/dashboard/remanufacturas/_components/remanufactura-manual-consumo-form'
import { RemanufacturaConsumoForm } from '@/app/dashboard/remanufacturas/consumo/remanufactura-consumo-form'
import { filterMaquinasByModulo } from '@/lib/maquina-sectores'
import { parseEtiquetaPaquete } from '@/lib/parse-etiqueta-paquete'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { deleteRemanufactura } from '@/lib/actions/remanufactura'
import { useCanEdit } from '@/hooks/use-can-edit'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, Download, Plus } from 'lucide-react'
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

function rowMatchesSearch(reg: RemanufacturaSectorConsumoRow, q: string): boolean {
  const s = q.trim().toLowerCase()
  if (!s) return true
  if ((reg.maquinaNombre ?? '').toLowerCase().includes(s)) return true
  if ((reg.productoNombre ?? '').toLowerCase().includes(s)) return true
  if ((reg.turno ?? '').toLowerCase().includes(s)) return true
  for (const e of reg.entradas) {
    if (e.paquete.codigoQr.toLowerCase().includes(s)) return true
    if (e.paquete.etiqueta.toLowerCase().includes(s)) return true
    const parsed = parseEtiquetaPaquete(e.paquete.etiqueta, e.paquete.codigoQr)
    if (parsed.prod.toLowerCase().includes(s)) return true
    if (parsed.mq.toLowerCase().includes(s)) return true
    if (parsed.cc.toLowerCase().includes(s)) return true
    if (parsed.cat.toLowerCase().includes(s)) return true
  }
  return false
}

function ConsumoRowPaqueteCell({ reg }: { reg: RemanufacturaSectorConsumoRow }) {
  if (reg.modo === 'manual') {
    return (
      <span className="text-xs font-medium leading-tight line-clamp-2" title={reg.productoNombre ?? undefined}>
        {reg.productoNombre ?? '—'}
      </span>
    )
  }
  if (reg.entradas.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>
  }
  const first = reg.entradas[0]!
  return (
    <div className="space-y-0">
      <PaqueteEtiquetaCell
        compact
        codigoQr={first.paquete.codigoQr}
        etiqueta={first.paquete.etiqueta}
      />
      {reg.entradas.length > 1 ? (
        <p className="text-[11px] leading-tight text-muted-foreground">
          +{reg.entradas.length - 1} paq. más
        </p>
      ) : null}
    </div>
  )
}

export function RemanufacturaSectorConsumoView({
  sector,
  machines,
  registros,
  listPath,
}: {
  sector: RemanufacturaSectorId
  machines: { id: string; nombre: string; sector: string | null; codigo: string | null }[]
  registros: RemanufacturaSectorConsumoRow[]
  listPath: string
}) {
  const router = useRouter()
  const canEdit = useCanEdit()
  const deleteRecord = useDeleteRecord()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [busqueda, setBusqueda] = useState('')
  const [maquinaFiltro, setMaquinaFiltro] = useState('')
  const [panel, setPanel] = useState<'closed' | 'manual' | 'qr'>('closed')
  const [editing, setEditing] = useState<RemanufacturaSectorConsumoRow | null>(null)
  const [viewing, setViewing] = useState<RemanufacturaSectorConsumoRow | null>(null)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)

  const maquinasTiempoMuerto = useMemo(
    () =>
      filterMaquinasByModulo(machines, sector === 1 ? 'remanufactura-1' : 'remanufactura-2').map((m) => ({
        id: m.id,
        nombre: m.nombre,
      })),
    [machines, sector]
  )

  const maquinasEnHistorial = useMemo(() => {
    const map = new Map<string, string>()
    for (const r of registros) {
      if (r.maquinaId && r.maquinaNombre) map.set(r.maquinaId, r.maquinaNombre)
    }
    return Array.from(map.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [registros])

  const filtered = useMemo(() => {
    let rows = filterByDates(registros, fechaDesde, fechaHasta)
    if (maquinaFiltro) rows = rows.filter((r) => r.maquinaId === maquinaFiltro)
    if (busqueda.trim()) rows = rows.filter((r) => rowMatchesSearch(r, busqueda))
    return rows
  }, [registros, fechaDesde, fechaHasta, maquinaFiltro, busqueda])

  const hasFiltrosActivos =
    !!fechaDesde || fechaHasta !== getLocalDateISO() || !!busqueda.trim() || !!maquinaFiltro

  const editManual = editing && editing.modo === 'manual'
  const editQr = editing && editing.modo === 'qr'

  const editPayloadManual = editManual
    ? {
        id: editing.id,
        fecha: editing.fecha,
        turno: editing.turno || '1',
        maquinaId: editing.maquinaId,
        productoId: editing.productoId || '',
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

  function exportExcel() {
    if (filtered.length === 0) {
      toast('No hay datos para exportar')
      return
    }
    const historialRows = filtered.map((r) => {
      const firstQr = r.entradas[0]
      const parsed = firstQr
        ? parseEtiquetaPaquete(firstQr.paquete.etiqueta, firstQr.paquete.codigoQr)
        : null
      return {
        Fecha: formatDateCL(r.fecha),
        Turno: r.turno ?? '—',
        Máquina: r.maquinaNombre ?? '—',
        'Código paquete': parsed?.codigo ?? '—',
        Producto: r.modo === 'manual' ? (r.productoNombre ?? '—') : (parsed?.prod ?? '—'),
        Piezas: r.totalPiezas,
        Paquetes: r.numeroPaquetes ?? '—',
        'M³': parseFloat(r.mts3),
      }
    })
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
          {canEdit && sector !== 1 ? (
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
          ) : null}
          {canEdit ? (
            <Button
              type="button"
              onClick={() => {
                setEditing(null)
                setPanel((p) => (p === 'qr' ? 'closed' : 'qr'))
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              {panel === 'qr' ? 'Ocultar formulario' : 'Registrar consumo'}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-[200px] flex-1 flex-col">
            <label className="mb-1 text-xs text-muted-foreground">Buscar</label>
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Código QR, producto, máquina…"
              className="h-9"
            />
          </div>
          <div className="flex flex-col">
            <label className="mb-1 text-xs text-muted-foreground">Máquina</label>
            <select
              className="flex h-9 w-44 rounded-md border border-input bg-background px-3 text-sm"
              value={maquinaFiltro}
              onChange={(e) => setMaquinaFiltro(e.target.value)}
            >
              <option value="">Todas</option>
              {maquinasEnHistorial.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label className="mb-1 text-xs text-muted-foreground">Fecha desde</label>
            <Input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="h-9 w-40"
            />
          </div>
          <div className="flex flex-col">
            <label className="mb-1 text-xs text-muted-foreground">Fecha hasta</label>
            <Input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="h-9 w-40"
              min={fechaDesde || undefined}
            />
          </div>
          {hasFiltrosActivos && (
            <Button
              type="button"
              variant="ghost"
              className="h-9"
              onClick={() => {
                setFechaDesde('')
                setFechaHasta(getLocalDateISO())
                setBusqueda('')
                setMaquinaFiltro('')
              }}
            >
              Limpiar filtros
            </Button>
          )}
          <div className="ml-auto self-end text-xs text-muted-foreground">
            {filtered.length} registro(s)
          </div>
        </div>
      </div>

      {canEdit && panel === 'manual' && (sector !== 1 || editManual) && (
        <div className="dashboard-panel">
          <RemanufacturaManualConsumoForm
            sector={sector}
            machines={machines}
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

      {canEdit && panel === 'qr' && (
        <div className="dashboard-panel">
          <RemanufacturaConsumoForm
            machines={machines}
            sector={sector}
            registro={editQr ? editPayloadQr : undefined}
            onDone={closeForm}
          />
        </div>
      )}

      <div className="dashboard-table-shell overflow-x-auto [&_td]:py-1.5 [&_th]:py-2">
        <Table>
          <TableHeader>
            <TableRow className="dashboard-table-header-row">
              <TableHead className="text-xs font-semibold text-foreground">Fecha</TableHead>
              <TableHead className="w-14 text-xs font-semibold text-foreground">Turno</TableHead>
              <TableHead className="text-xs font-semibold text-foreground">Máquina</TableHead>
              <TableHead className="min-w-[12rem] text-xs font-semibold text-foreground">
                Paquete ingresado
              </TableHead>
              <TableHead className="w-16 text-right text-xs font-semibold text-foreground">Piezas</TableHead>
              <TableHead className="w-12 text-right text-xs font-semibold text-foreground">Paq.</TableHead>
              <TableHead className="w-20 text-right text-xs font-semibold text-foreground">M³</TableHead>
              <TableHead className="min-w-[13.5rem] whitespace-nowrap text-right text-xs font-semibold text-foreground">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-16 py-4 text-center text-sm text-muted-foreground">
                  {hasFiltrosActivos
                    ? 'No hay registros que coincidan con los filtros.'
                    : 'No hay registros de consumo.'}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((reg) => (
                <TableRow key={reg.id} className="border-border">
                  <TableCell className="whitespace-nowrap text-xs font-medium">
                    {formatDateCL(reg.fecha)}
                  </TableCell>
                  <TableCell className="text-xs">{reg.turno ?? '—'}</TableCell>
                  <TableCell className="max-w-[7rem] truncate text-xs" title={reg.maquinaNombre ?? undefined}>
                    {reg.maquinaNombre ?? '—'}
                  </TableCell>
                  <TableCell className="align-top">
                    <ConsumoRowPaqueteCell reg={reg} />
                  </TableCell>
                  <TableCell className="text-right text-xs tabular-nums">{reg.totalPiezas}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums">{reg.numeroPaquetes ?? '—'}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums">
                    {formatNumberChile(parseFloat(reg.mts3), 4)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-1.5 text-right align-middle">
                    <div className="inline-flex flex-nowrap items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 shrink-0 px-2 text-xs"
                        onClick={() => setViewing(reg)}
                      >
                        Ver
                      </Button>
                      {canEdit ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 shrink-0 px-2 text-xs"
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
                            variant="outline"
                            size="sm"
                            className="h-6 shrink-0 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() =>
                              void deleteRecord({
                                title: 'Eliminar registro de consumo',
                                description:
                                  'Se eliminará este registro y sus datos asociados. Los paquetes QR de ingreso pueden reactivarse. Esta acción no se puede deshacer.',
                                action: () => deleteRemanufactura(reg.id),
                              })
                            }
                          >
                            Eliminar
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

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="shrink-0 border-b px-6 py-4">
            <DialogTitle>Detalle de consumo — remanufactura</DialogTitle>
            {viewing && (
              <p className="text-sm text-muted-foreground">
                Registro del {formatDateCL(viewing.fecha)}
                {viewing.maquinaNombre ? ` · ${viewing.maquinaNombre}` : ''}
              </p>
            )}
          </DialogHeader>
          {viewing && (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Fecha</dt>
                  <dd className="mt-0.5 text-sm font-medium">{formatDateCL(viewing.fecha)}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Turno</dt>
                  <dd className="mt-0.5 text-sm font-medium">{viewing.turno ?? '—'}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Máquina</dt>
                  <dd className="mt-0.5 text-sm font-medium">{viewing.maquinaNombre ?? '—'}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Total piezas</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{viewing.totalPiezas}</dd>
                </div>
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5 sm:col-span-2 lg:col-span-2">
                  <dt className="text-xs font-medium text-muted-foreground">Total m³</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">
                    {formatNumberChile(parseFloat(viewing.mts3), 4)}
                  </dd>
                </div>
              </dl>

              {viewing.observaciones?.trim() ? (
                <div className="rounded-lg border border-dashed px-3 py-2.5">
                  <p className="text-xs font-medium text-muted-foreground">Observaciones</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{viewing.observaciones.trim()}</p>
                </div>
              ) : null}

              {viewing.modo === 'manual' ? (
                <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
                  <p className="text-xs font-medium text-muted-foreground">Producto (ingreso manual)</p>
                  <p className="mt-0.5 text-sm font-medium">{viewing.productoNombre ?? '—'}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Paquetes escaneados ({viewing.entradas.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Código del paquete de aserradero/re-aserrío ingresado. Al registrar consumo el QR queda
                    inhabilitado; el código nuevo se genera al registrar producción en remanufactura.
                  </p>
                  <div className="dashboard-table-shell overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="dashboard-table-header-row hover:bg-transparent">
                          <TableHead className="w-10 text-center font-semibold text-foreground">#</TableHead>
                          <TableHead className="min-w-[140px] font-semibold text-foreground">Paquete</TableHead>
                          <TableHead className="w-24 text-right font-semibold text-foreground">Piezas</TableHead>
                          <TableHead className="w-28 text-right font-semibold text-foreground">m³</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {viewing.entradas.map((e, i) => (
                          <TableRow key={`${viewing.id}-${e.aserrioPaqueteId}`}>
                            <TableCell className="text-center text-muted-foreground tabular-nums">
                              {i + 1}
                            </TableCell>
                            <TableCell>
                              <PaqueteEtiquetaCell
                                codigoQr={e.paquete.codigoQr}
                                etiqueta={e.paquete.etiqueta}
                              />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{e.cantidad}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatNumberChile(parseFloat(e.mts3), 4)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="border-t-2 bg-muted/40 font-medium hover:bg-muted/40">
                          <TableCell colSpan={2} className="text-right text-sm">
                            Totales
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{viewing.totalPiezas}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumberChile(parseFloat(viewing.mts3), 4)}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={maquinasTiempoMuerto}
        editing={null}
      />
    </div>
  )
}
