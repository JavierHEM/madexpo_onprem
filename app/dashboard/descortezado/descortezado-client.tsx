'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Search, Clock, PackageX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ExportButtons, FilterBar, FilterField, RowActions, TableEmptyRow, TableShell } from '@/components/app'
import { fmtEntero, fmtFecha, fmtM3Jas, fmtNumero } from '@/lib/formato'
import { deleteDescortezado } from '@/lib/actions/descortezado'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { DescortezadoForm } from './descortezado-form'
import { DescortezadoDailySummary } from '@/components/descortezado/descortezado-daily-summary'
import { DescortezadoMonthlySummary } from '@/components/descortezado/descortezado-monthly-summary'
import type { DescortezadoProductionRow } from '@/components/descortezado/types'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { MermaFormDialog } from '@/components/mermas/merma-form-dialog'
import { toast } from 'sonner'

const ITEMS_PER_PAGE = 10

type M = {
  id: string
  nombre: string
  sector: string | null
  codigo?: string | null
}
type T = { id: string; nombre: string; medida: string; mts3: string }

export function DescortezadoClient({
  production,
  machines,
  allMachines,
  trozos,
}: {
  production: DescortezadoProductionRow[]
  machines: M[]
  /** Todas las máquinas (con sector) para tiempos muertos / mermas filtrados por módulo. */
  allMachines: M[]
  trozos: T[]
}) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [searchTerm, setSearchTerm] = useState('')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [editing, setEditing] = useState<DescortezadoProductionRow | null>(null)
  const [viewing, setViewing] = useState<DescortezadoProductionRow | null>(null)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)
  const [mermaOpen, setMermaOpen] = useState(false)

  const validateDateRange = (desde: string, hasta: string): boolean => {
    if (!desde || !hasta) return true
    const diff = Math.abs(new Date(hasta).getTime() - new Date(desde).getTime())
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) <= 365
  }

  const filteredProduction = useMemo(() => {
    return production.filter((item) => {
      const maquinaMatch = (item.maquina?.nombre ?? '').toLowerCase().includes(searchTerm.toLowerCase())
      const medidaMatch = item.detalles.some(
        (d) =>
          (d.trozo?.medida ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (d.trozo?.nombre ?? '').toLowerCase().includes(searchTerm.toLowerCase())
      )
      const matchesSearch = searchTerm === '' || maquinaMatch || medidaMatch

      let matchesDate = true
      const itemDate =
        typeof item.fecha === 'string'
          ? item.fecha.includes('T')
            ? item.fecha.split('T')[0]!
            : item.fecha.slice(0, 10)
          : new Date(item.fecha).toISOString().slice(0, 10)

      if (fechaDesde) matchesDate = matchesDate && itemDate >= fechaDesde
      if (fechaHasta) matchesDate = matchesDate && itemDate <= fechaHasta

      return matchesSearch && matchesDate
    })
  }, [production, searchTerm, fechaDesde, fechaHasta])

  const totalPages = Math.ceil(filteredProduction.length / ITEMS_PER_PAGE) || 1
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const paginatedProduction = filteredProduction.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, fechaDesde, fechaHasta])

  async function handleExportRegistrosExcel() {
    if (filteredProduction.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      ;(await import('@/lib/descortezado-export')).exportDescortezadoRegistrosExcel(
        filteredProduction,
        fechaDesde,
        fechaHasta
      )
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  async function handleExportReportePdf() {
    if (filteredProduction.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    try {
      await (
        await import('@/lib/descortezado-export-pdf')
      ).exportDescortezadoReportPdf(filteredProduction, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  function handleDelete(reg: DescortezadoProductionRow) {
    void deleteRecord({
      title: 'Eliminar descortezado',
      description: `Se eliminará el registro del ${fmtFecha(reg.fecha)} y sus detalles. Esta acción no se puede deshacer.`,
      action: () => deleteDescortezado(reg.id),
    })
  }

  const registroForm = editing
    ? {
        id: editing.id,
        fecha: editing.fecha,
        maquinaId: editing.maquinaId,
        m3RechazoManual: editing.m3RechazoManual,
        detalles: editing.detalles.map((d) => ({
          trozoId: d.trozoId,
          cantidad: d.cantidad,
          cantidadRechazo: d.cantidadRechazo,
        })),
      }
    : undefined

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        <Button type="button" variant="outline" onClick={() => setTiempoMuertoOpen(true)}>
          <Clock aria-hidden />
          Tiempos muertos
        </Button>
        <Button type="button" variant="outline" onClick={() => setMermaOpen(true)}>
          <PackageX aria-hidden />
          Mermas
        </Button>
        <ExportButtons
          onExcel={handleExportRegistrosExcel}
          onPdf={handleExportReportePdf}
          disabled={filteredProduction.length === 0}
        />
        <Button asChild>
          <Link href="/dashboard/descortezado/nuevo">
            <Plus aria-hidden />
            Registrar producción
          </Link>
        </Button>
      </div>

      <FilterBar
        actions={
          fechaDesde || fechaHasta ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFechaDesde('')
                setFechaHasta('')
              }}
            >
              Limpiar fechas
            </Button>
          ) : null
        }
      >
        <FilterField label="Buscar" htmlFor="desc-buscar">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input
              id="desc-buscar"
              placeholder="Buscar por máquina o medida..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </FilterField>
        <FilterField label="Fecha inicial" htmlFor="desc-desde">
          <Input
            id="desc-desde"
            type="date"
            value={fechaDesde}
            onChange={(e) => {
              const v = e.target.value
              if (fechaHasta && v && !validateDateRange(v, fechaHasta)) {
                toast.error('El rango de fechas no puede exceder 365 días')
                return
              }
              setFechaDesde(v)
            }}
          />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="desc-hasta">
          <Input
            id="desc-hasta"
            type="date"
            value={fechaHasta}
            onChange={(e) => {
              const v = e.target.value
              if (fechaDesde && v && !validateDateRange(fechaDesde, v)) {
                toast.error('El rango de fechas no puede exceder 365 días')
                return
              }
              setFechaHasta(v)
            }}
            min={fechaDesde || undefined}
          />
        </FilterField>
      </FilterBar>

      <Tabs defaultValue="history" className="w-full">
        <TabsList className="grid h-auto w-full max-w-2xl grid-cols-3">
          <TabsTrigger value="history">Historial</TabsTrigger>
          <TabsTrigger value="daily-summary">Resumen del día</TabsTrigger>
          <TabsTrigger value="monthly-summary">Resumen del mes</TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-4">
          <TableShell>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Máquina</TableHead>
                  <TableHead className="text-center">N.º de mediciones</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                  <TableHead className="text-right">Rechazo (piezas)</TableHead>
                  <TableHead className="text-right">Total (m³ JAS)</TableHead>
                  <TableHead className="text-right">Rechazo (m³ JAS)</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProduction.length === 0 ? (
                  <TableEmptyRow colSpan={8}>
                    {searchTerm || fechaDesde || fechaHasta ? 'Sin resultados para la búsqueda.' : 'Sin registros.'}
                  </TableEmptyRow>
                ) : (
                  paginatedProduction.map((item) => {
                    const numMediciones = item.detalles?.length || 0
                    const totalRechazoPiezas = item.detalles.reduce((sum, d) => sum + (d.cantidadRechazo || 0), 0)
                    const totalRechazoM3Sistema = item.detalles.reduce(
                      (sum, d) => sum + parseFloat(d.mts3Rechazo?.toString() || '0'),
                      0
                    )
                    const totalRechazoM3Manual = parseFloat(item.m3RechazoManual || '0') || 0
                    const totalRechazoM3 = totalRechazoM3Sistema + totalRechazoM3Manual
                    return (
                      <TableRow key={item.id} className="border-b border-border/60">
                        <TableCell>{fmtFecha(item.fecha)}</TableCell>
                        <TableCell className="font-medium">{item.maquina?.nombre ?? '—'}</TableCell>
                        <TableCell className="text-center tabular-nums">{fmtEntero(numMediciones)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtEntero(item.total)}</TableCell>
                        <TableCell className="text-right tabular-nums">{fmtEntero(totalRechazoPiezas)}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {fmtM3Jas(parseFloat(item.mts3))}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {fmtM3Jas(totalRechazoM3)}
                        </TableCell>
                        <TableCell className="text-right">
                          <RowActions
                            onView={() => setViewing(item)}
                            onEdit={() => setEditing(item)}
                            onDelete={() => handleDelete(item)}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </TableShell>

          {totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Mostrando {fmtEntero(startIndex + 1)} -{' '}
                {fmtEntero(Math.min(startIndex + ITEMS_PER_PAGE, filteredProduction.length))} de{' '}
                {fmtEntero(filteredProduction.length)} registros
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </Button>
                <span>
                  {currentPage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="daily-summary" className="mt-4">
          <DescortezadoDailySummary production={production} />
        </TabsContent>

        <TabsContent value="monthly-summary" className="mt-4">
          <DescortezadoMonthlySummary production={production} />
        </TabsContent>
      </Tabs>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar registro de descortezado</DialogTitle>
          </DialogHeader>
          {editing && (
            <DescortezadoForm
              machines={machines}
              trozos={trozos}
              registro={registroForm}
              variant="modal"
              onSaved={() => {
                setEditing(null)
                router.refresh()
              }}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalle de descortezado — {viewing ? fmtFecha(viewing.fecha) : ''}</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/30 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Fecha</p>
                  <p className="font-medium">{fmtFecha(viewing.fecha)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Máquina</p>
                  <p className="font-medium">{viewing.maquina?.nombre ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total cantidad</p>
                  <p className="font-medium">{fmtEntero(viewing.total)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total (m³ JAS)</p>
                  <p className="font-medium">{fmtM3Jas(parseFloat(viewing.mts3))}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Rechazo manual (m³ JAS)</p>
                  <p className="font-medium">{fmtM3Jas(parseFloat(viewing.m3RechazoManual || '0'))}</p>
                </div>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Detalle de mediciones</h3>
                <div className="overflow-hidden rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead className="text-xs">Medida</TableHead>
                        <TableHead className="text-right text-xs">Cantidad</TableHead>
                        <TableHead className="text-right text-xs">Rechazo (sist.)</TableHead>
                        <TableHead className="text-right text-xs">Factor (m³ JAS)</TableHead>
                        <TableHead className="text-right text-xs">Total (m³ JAS)</TableHead>
                        <TableHead className="text-right text-xs">Rechazo (m³ JAS)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {viewing.detalles?.length ? (
                        viewing.detalles.map((detalle, idx) => (
                          <TableRow key={`${viewing.id}-${idx}`}>
                            <TableCell>
                              {detalle.trozo ? (
                                <span>
                                  {detalle.trozo.medida.includes('"')
                                    ? detalle.trozo.medida
                                    : `${detalle.trozo.medida}"`}{' '}
                                  — {detalle.trozo.nombre}
                                </span>
                              ) : (
                                '—'
                              )}
                            </TableCell>
                            <TableCell className="text-right">{fmtEntero(detalle.cantidad)}</TableCell>
                            <TableCell className="text-right">{fmtEntero(detalle.cantidadRechazo || 0)}</TableCell>
                            <TableCell className="text-right">
                              {detalle.trozo ? fmtNumero(parseFloat(detalle.trozo.mts3), 5) : '—'}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {fmtM3Jas(parseFloat(detalle.mts3?.toString() || '0'))}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {fmtM3Jas(parseFloat(detalle.mts3Rechazo?.toString() || '0'))}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground">
                            Sin detalles por trozo.
                          </TableCell>
                        </TableRow>
                      )}
                      {viewing.detalles?.length ? (
                        <TableRow className="bg-muted/50 font-semibold">
                          <TableCell>Totales</TableCell>
                          <TableCell className="text-right">{fmtEntero(viewing.total)}</TableCell>
                          <TableCell className="text-right">
                            {fmtEntero(viewing.detalles.reduce((s, d) => s + (d.cantidadRechazo || 0), 0))}
                          </TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right">{fmtM3Jas(parseFloat(viewing.mts3))}</TableCell>
                          <TableCell className="text-right">
                            {fmtM3Jas(
                              viewing.detalles.reduce((s, d) => s + parseFloat(d.mts3Rechazo?.toString() || '0'), 0)
                            )}
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </TableBody>
                  </Table>
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <Button type="button" variant="outline" onClick={() => setViewing(null)}>
                  Cerrar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={allMachines}
        modulo="descortezado"
        editing={null}
      />

      <MermaFormDialog
        open={mermaOpen}
        onOpenChange={setMermaOpen}
        maquinas={allMachines}
        modulo="descortezado"
        editing={null}
      />
    </div>
  )
}
