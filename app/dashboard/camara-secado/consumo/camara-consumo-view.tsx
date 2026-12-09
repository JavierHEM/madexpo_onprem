'use client'

import { useMemo, useState } from 'react'
import { ExportButtons, FilterBar, FilterField, TableEmptyRow, TableShell, RowActions } from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PaqueteEtiquetaCell } from '@/components/paquetes/paquete-etiqueta-cell'
import { CamaraConsumoForm } from './camara-consumo-form'
import { TiempoMuertoFormDialog } from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'
import { getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import { deleteCamaraSecado } from '@/lib/actions/camara-secado'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Clock, Plus } from 'lucide-react'
import { toast } from 'sonner'

export type CamaraConsumoRow = {
  id: string
  fechaIngreso: string
  diasProgramados: number
  fechaSalidaEstimada: string | null
  estado: string | null
  observaciones: string | null
  mts3: string
  paquete: { codigoQr: string; etiqueta: string }
}

function filterByDates(rows: CamaraConsumoRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fechaIngreso.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

type MaquinaOpt = { id: string; nombre: string; sector?: string | null }

export function CamaraConsumoView({ registros, maquinas }: { registros: CamaraConsumoRow[]; maquinas: MaquinaOpt[] }) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [tiempoMuertoOpen, setTiempoMuertoOpen] = useState(false)

  const filtered = useMemo(() => filterByDates(registros, fechaDesde, fechaHasta), [registros, fechaDesde, fechaHasta])

  async function exportExcel() {
    if (filtered.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    const rows = filtered.map((r) => ({
      'Fecha ingreso': fmtFecha(r.fechaIngreso),
      Código: r.paquete.codigoQr,
      Etiqueta: r.paquete.etiqueta,
      'Días prog.': r.diasProgramados,
      'Salida est.': r.fechaSalidaEstimada ? fmtFecha(r.fechaSalidaEstimada) : '—',
      Estado: r.estado ?? '—',
      'm³ est.': parseFloat(r.mts3),
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Ingresos cámara')
    XLSX.writeFile(wb, `camara_secado_ingresos_${getLocalDateISO()}.xlsx`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Historial de ingresos a cámara</h2>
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
          <ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />
          <Button type="button" onClick={() => setIsFormOpen((o) => !o)}>
            <Plus className="mr-2 h-4 w-4" />
            {isFormOpen ? 'Ocultar formulario' : 'Nuevo ingreso'}
          </Button>
        </div>
      </div>

      <FilterBar>
        <FilterField label="Fecha inicial" htmlFor="cac-f1">
          <Input id="cac-f1" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Fecha final" htmlFor="cac-f2">
          <Input
            id="cac-f2"
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            min={fechaDesde || undefined}
          />
        </FilterField>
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
        <div className="ml-auto text-xs text-muted-foreground">{fmtEntero(filtered.length)} registro(s)</div>
      </FilterBar>

      {isFormOpen && (
        <div className="dashboard-panel">
          <CamaraConsumoForm
            onDone={() => {
              setIsFormOpen(false)
              router.refresh()
            }}
          />
        </div>
      )}

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ingreso</TableHead>
              <TableHead className="min-w-[14rem]">Paquete</TableHead>
              <TableHead>Días prog.</TableHead>
              <TableHead>Salida est.</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">m³ est.</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={7}>No hay registros.</TableEmptyRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-border">
                  <TableCell className="font-medium">{fmtFecha(r.fechaIngreso)}</TableCell>
                  <TableCell>
                    <PaqueteEtiquetaCell codigoQr={r.paquete.codigoQr} etiqueta={r.paquete.etiqueta} />
                  </TableCell>
                  <TableCell className="tabular-nums">{fmtEntero(r.diasProgramados)}</TableCell>
                  <TableCell>{r.fechaSalidaEstimada ? fmtFecha(r.fechaSalidaEstimada) : '—'}</TableCell>
                  <TableCell>{r.estado ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(r.mts3))}</TableCell>
                  <TableCell className="text-right">
                    {r.estado === 'en_proceso' && (
                      <RowActions
                        onDelete={() =>
                          void deleteRecord({
                            title: 'Eliminar ingreso a cámara',
                            description:
                              'Solo use esta opción si el ingreso fue un error de carga. Se eliminará el registro en proceso.',
                            action: () => deleteCamaraSecado(r.id),
                          })
                        }
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <TiempoMuertoFormDialog
        open={tiempoMuertoOpen}
        onOpenChange={setTiempoMuertoOpen}
        maquinas={maquinas}
        modulo="camara-secado"
        editing={null}
      />
    </div>
  )
}
