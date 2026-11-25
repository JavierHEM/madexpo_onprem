'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Search, Edit, Eye, Trash2, Download, Clock, FileText, PackageX } from 'lucide-react'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateCL } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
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

type M = { id: string; nombre: string; sector: string | null; codigo?: string | null }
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
      toast('No hay datos para exportar')
      return
    }
    try {
      (await import('@/lib/descortezado-export')).exportDescortezadoRegistrosExcel(filteredProduction, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  async function handleExportReportePdf() {
    if (filteredProduction.length === 0) {
      toast('No hay datos para exportar')
      return
    }
    try {
      await (await import('@/lib/descortezado-export-pdf')).exportDescortezadoReportPdf(filteredProduction, fechaDesde, fechaHasta)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  function handleDelete(reg: DescortezadoProductionRow) {
    void deleteRecord({
      title: 'Eliminar descortezado',
      description: `Se eliminará el registro del ${formatDateCL(reg.fecha)} y sus detalles. Esta acción no se puede deshacer.`,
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
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por Máquina o Medida..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha Desde</span>
            <Input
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
              className="w-40"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fecha Hasta</span>
            <Input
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
              className="w-40"
              min={fechaDesde || undefined}
            />
          </div>
          {(fechaDesde || fechaHasta) && (
            <Button
              type="button"
              variant="ghost"
              className="self-end"
              onClick={() => {
                setFechaDesde('')
                setFechaHasta('')
              }}
            >
              Limpiar fechas
            </Button>
          )}
        </div>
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
            onClick={handleExportRegistrosExcel}
            title="Exportar tabla de registros a Excel"
          >
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleExportReportePdf}
            title="Reporte agregado por diámetro (formato cliente)"
          >
            <FileText className="mr-2 h-4 w-4" />
            Reporte PDF
          </Button>
          <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Link href="/dashboard/descortezado/nuevo">
              <Plus className="mr-2 h-4 w-4" />
              Registrar Producción
            </Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="history" className="w-full">
        <TabsList className="grid h-auto w-full max-w-2xl grid-cols-3">
          <TabsTrigger value="history">Historial</TabsTrigger>
          <TabsTrigger value="daily-summary">Resumen del Día</TabsTrigger>
          <TabsTrigger value="monthly-summary">Resumen del Mes</TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-4">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="border-b bg-muted/50 hover:bg-muted/50">
                  <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Fecha</TableHead>
                  <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Máquina</TableHead>
                  <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                    N° Mediciones
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                    Cantidad
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                    Rechazo (piezas)
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                    Total (M³ JAS)
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                    Rechazo (M³ JAS)
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProduction.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      No se encontraron registros.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedProduction.map((item) => {
                    const numMediciones = item.detalles?.length || 0
                    const totalRechazoPiezas = item.detalles.reduce(
                      (sum, d) => sum + (d.cantidadRechazo || 0),
                      0
                    )
                    const totalRechazoM3Sistema = item.detalles.reduce(
                      (sum, d) => sum + parseFloat(d.mts3Rechazo?.toString() || '0'),
                      0
                    )
                    const totalRechazoM3Manual = parseFloat(item.m3RechazoManual || '0') || 0
                    const totalRechazoM3 = totalRechazoM3Sistema + totalRechazoM3Manual
                    return (
                      <TableRow key={item.id} className="border-b border-border/60">
                        <TableCell>{formatDateCL(item.fecha)}</TableCell>
                        <TableCell className="font-medium">{item.maquina?.nombre ?? '—'}</TableCell>
                        <TableCell className="text-center">{numMediciones}</TableCell>
                        <TableCell className="text-right">{item.total}</TableCell>
                        <TableCell className="text-right">{totalRechazoPiezas}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatNumberChile(parseFloat(item.mts3))}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatNumberChile(totalRechazoM3)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Ver detalle"
                              onClick={() => setViewing(item)}
                            >
                              <Eye className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Editar"
                              onClick={() => setEditing(item)}
                            >
                              <Edit className="h-4 w-4 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Eliminar"
                              onClick={() => handleDelete(item)}
                            >
                              <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Mostrando {startIndex + 1} - {Math.min(startIndex + ITEMS_PER_PAGE, filteredProduction.length)}{' '}
                de {filteredProduction.length} registros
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
            <DialogTitle>
              Detalle de descortezado — {viewing ? formatDateCL(viewing.fecha) : ''}
            </DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/30 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Fecha</p>
                  <p className="font-medium">{formatDateCL(viewing.fecha)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Máquina</p>
                  <p className="font-medium">{viewing.maquina?.nombre ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total cantidad</p>
                  <p className="font-medium">{viewing.total}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total (M³ JAS)</p>
                  <p className="font-medium">{formatNumberChile(parseFloat(viewing.mts3))}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Rechazo manual (M³ JAS)</p>
                  <p className="font-medium">
                    {formatNumberChile(parseFloat(viewing.m3RechazoManual || '0'))}
                  </p>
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
                        <TableHead className="text-right text-xs">Factor (M³ JAS)</TableHead>
                        <TableHead className="text-right text-xs">Total (M³ JAS)</TableHead>
                        <TableHead className="text-right text-xs">Rechazo (M³ JAS)</TableHead>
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
                            <TableCell className="text-right">{detalle.cantidad}</TableCell>
                            <TableCell className="text-right">{detalle.cantidadRechazo || 0}</TableCell>
                            <TableCell className="text-right">
                              {detalle.trozo
                                ? formatNumberChile(parseFloat(detalle.trozo.mts3))
                                : '—'}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatNumberChile(parseFloat(detalle.mts3?.toString() || '0'))}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatNumberChile(parseFloat(detalle.mts3Rechazo?.toString() || '0'))}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground">
                            No hay detalles por trozo
                          </TableCell>
                        </TableRow>
                      )}
                      {viewing.detalles?.length ? (
                        <TableRow className="bg-muted/50 font-semibold">
                          <TableCell>Totales</TableCell>
                          <TableCell className="text-right">{viewing.total}</TableCell>
                          <TableCell className="text-right">
                            {viewing.detalles.reduce((s, d) => s + (d.cantidadRechazo || 0), 0)}
                          </TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right">
                            {formatNumberChile(parseFloat(viewing.mts3), 1)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumberChile(
                              viewing.detalles.reduce(
                                (s, d) => s + parseFloat(d.mts3Rechazo?.toString() || '0'),
                                0
                              ),
                              1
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
