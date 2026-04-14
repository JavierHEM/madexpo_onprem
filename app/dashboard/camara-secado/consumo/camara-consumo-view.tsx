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
import { CamaraConsumoForm } from './camara-consumo-form'
import { formatDateCL, getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { deleteCamaraSecado } from '@/lib/actions/camara-secado'
import { useRouter } from 'next/navigation'
import { Download, Plus } from 'lucide-react'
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

export function CamaraConsumoView({ registros }: { registros: CamaraConsumoRow[] }) {
  const router = useRouter()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [isFormOpen, setIsFormOpen] = useState(false)

  const filtered = useMemo(
    () => filterByDates(registros, fechaDesde, fechaHasta),
    [registros, fechaDesde, fechaHasta]
  )

  function exportExcel() {
    if (filtered.length === 0) {
      toast('No hay datos para exportar')
      return
    }
    const rows = filtered.map((r) => ({
      'Fecha ingreso': formatDateCL(r.fechaIngreso),
      Código: r.paquete.codigoQr,
      Etiqueta: r.paquete.etiqueta,
      'Días prog.': r.diasProgramados,
      'Salida est.': r.fechaSalidaEstimada ? formatDateCL(r.fechaSalidaEstimada) : '—',
      Estado: r.estado ?? '—',
      'M³ est.': parseFloat(r.mts3),
    }))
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
            onClick={exportExcel}
          >
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button
            type="button"
            onClick={() => setIsFormOpen((o) => !o)}
            
          >
            <Plus className="mr-2 h-4 w-4" />
            {isFormOpen ? 'Ocultar formulario' : 'Nuevo ingreso'}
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
          <CamaraConsumoForm
            onDone={() => {
              setIsFormOpen(false)
              router.refresh()
            }}
          />
        </div>
      )}

      <div className="dashboard-table-shell">
        <Table>
          <TableHeader>
            <TableRow className="dashboard-table-header-row">
              <TableHead className="font-semibold text-foreground">Ingreso</TableHead>
              <TableHead className="font-semibold text-foreground">Paquete</TableHead>
              <TableHead className="font-semibold text-foreground">Días prog.</TableHead>
              <TableHead className="font-semibold text-foreground">Salida est.</TableHead>
              <TableHead className="font-semibold text-foreground">Estado</TableHead>
              <TableHead className="text-right font-semibold text-foreground">M³ est.</TableHead>
              <TableHead className="text-right font-semibold text-foreground">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  No hay registros.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-border">
                  <TableCell className="font-medium">{formatDateCL(r.fechaIngreso)}</TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-muted-foreground">{r.paquete.codigoQr}</span>
                    <br />
                    <span className="line-clamp-2 text-sm">{r.paquete.etiqueta}</span>
                  </TableCell>
                  <TableCell>{r.diasProgramados}</TableCell>
                  <TableCell>
                    {r.fechaSalidaEstimada ? formatDateCL(r.fechaSalidaEstimada) : '—'}
                  </TableCell>
                  <TableCell>{r.estado ?? '—'}</TableCell>
                  <TableCell className="text-right">{formatNumberChile(parseFloat(r.mts3), 4)}</TableCell>
                  <TableCell className="text-right">
                    {r.estado === 'en_proceso' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={async () => {
                          if (!confirm('¿Eliminar este ingreso? Solo si fue un error de carga.')) return
                          try {
                            await deleteCamaraSecado(r.id)
                            router.refresh()
                          } catch {
                            toast.error('No se puede eliminar.')
                          }
                        }}
                      >
                        Eliminar
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
