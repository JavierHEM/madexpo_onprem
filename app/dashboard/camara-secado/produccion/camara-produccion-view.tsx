'use client'

import { useMemo, useState } from 'react'
import { ExportButtons, FilterBar, FilterField, TableEmptyRow, TableShell } from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PaqueteEtiquetaCell } from '@/components/paquetes/paquete-etiqueta-cell'
import { getLocalDateISO } from '@/lib/date'
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import { registrarSalidaCamaraSecado } from '@/lib/actions/camara-secado'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { toast } from 'sonner'

export type CamaraProduccionRow = {
  id: string
  fechaIngreso: string
  diasProgramados: number
  fechaSalidaEstimada: string | null
  mts3: string
  paquete: { codigoQr: string; etiqueta: string }
}

function filterByDates(rows: CamaraProduccionRow[], desde: string, hasta: string) {
  return rows.filter((r) => {
    const d = r.fechaIngreso.slice(0, 10)
    if (desde && d < desde) return false
    if (hasta && d > hasta) return false
    return true
  })
}

export function CamaraProduccionView({ enProceso }: { enProceso: CamaraProduccionRow[] }) {
  const router = useRouter()
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState(getLocalDateISO())
  const [salidaId, setSalidaId] = useState<string | null>(null)
  const [fechaSalida, setFechaSalida] = useState(getLocalDateISO())
  const [pending, setPending] = useState(false)

  const filtered = useMemo(() => filterByDates(enProceso, fechaDesde, fechaHasta), [enProceso, fechaDesde, fechaHasta])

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
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'En cámara')
    XLSX.writeFile(wb, `camara_secado_en_proceso_${getLocalDateISO()}.xlsx`)
  }

  async function confirmarSalida() {
    if (!salidaId) return
    setPending(true)
    try {
      await registrarSalidaCamaraSecado({
        id: salidaId,
        fechaSalidaReal: fechaSalida,
      })
      setSalidaId(null)
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Error')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Paquetes en cámara (listos para salida)</h2>
        <ExportButtons onExcel={exportExcel} disabled={filtered.length === 0} />
      </div>

      <FilterBar>
        <FilterField label="Ingreso desde" htmlFor="cap-f1">
          <Input id="cap-f1" type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        </FilterField>
        <FilterField label="Ingreso hasta" htmlFor="cap-f2">
          <Input
            id="cap-f2"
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
        <div className="ml-auto text-xs text-muted-foreground">{fmtEntero(filtered.length)} en proceso</div>
      </FilterBar>

      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ingreso</TableHead>
              <TableHead className="min-w-[14rem]">Paquete</TableHead>
              <TableHead>Días prog.</TableHead>
              <TableHead>Salida est.</TableHead>
              <TableHead className="text-right">m³ est.</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={6}>No hay paquetes en proceso en cámara.</TableEmptyRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="border-border">
                  <TableCell className="font-medium">{fmtFecha(r.fechaIngreso)}</TableCell>
                  <TableCell>
                    <PaqueteEtiquetaCell codigoQr={r.paquete.codigoQr} etiqueta={r.paquete.etiqueta} />
                  </TableCell>
                  <TableCell className="tabular-nums">{fmtEntero(r.diasProgramados)}</TableCell>
                  <TableCell>{r.fechaSalidaEstimada ? fmtFecha(r.fechaSalidaEstimada) : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(parseFloat(r.mts3))}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="sm"

                      onClick={() => {
                        setSalidaId(r.id)
                        setFechaSalida(getLocalDateISO())
                      }}
                    >
                      <LogOut aria-hidden />
                      Registrar salida
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <Dialog open={!!salidaId} onOpenChange={(o) => !o && setSalidaId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar salida de cámara</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Fecha de salida real</Label>
              <Input type="date" value={fechaSalida} onChange={(e) => setFechaSalida(e.target.value)} />
            </div>
            <p className="text-xs text-muted-foreground">
              Se calcularán los días reales entre el ingreso y esta fecha y el estado pasará a completado.
            </p>
            <Button type="button" disabled={pending} className="w-full" onClick={() => void confirmarSalida()}>
              Confirmar salida
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
