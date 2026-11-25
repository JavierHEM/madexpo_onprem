'use client'

import {
  filterMaquinasByModulo,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
  maquinaSectorForRemanufactura,
} from '@/lib/maquina-sectores'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { lookupPaqueteRemanufactura, saveRemanufacturaConsumoPaquetesQr } from '@/lib/actions/remanufactura'
import type { RemanufacturaSectorId } from '@/lib/remanufactura-sectors'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Loader2, Plus, QrCode, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import dynamic from 'next/dynamic'

const PaqueteQrScanner = dynamic(
  () => import('@/components/reaserrio/paquete-qr-scanner').then((m) => m.PaqueteQrScanner),
  { ssr: false }
)

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }

type Linea = {
  id: string
  etiqueta: string
  codigoQr: string
  cantidadPiezas: number
  mts3: string
  productoNombre: string | null
}

type Edit = {
  id: string
  fecha: string
  maquinaId: string
  observaciones: string | null
  paqueteIds: string[]
  lineas: Linea[]
}

export function RemanufacturaConsumoForm({
  machines,
  registro,
  onDone,
  sector = 1 as RemanufacturaSectorId,
}: {
  machines: M[]
  registro?: Edit | null
  onDone?: () => void
  sector?: RemanufacturaSectorId
}) {
  const router = useRouter()
  const [fecha, setFecha] = useState(getLocalDateISO())
  const [maquinaId, setMaquinaId] = useState('')
  const [obs, setObs] = useState('')
  const [codigo, setCodigo] = useState('')
  const [lineas, setLineas] = useState<Linea[]>([])
  const [loading, setLoading] = useState(false)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)

  const moduloRm = sector === 1 ? 'remanufactura-1' : 'remanufactura-2'
  const maquinasSector = useMemo(
    () => filterMaquinasByModulo(machines, moduloRm, registro?.maquinaId),
    [machines, moduloRm, registro?.maquinaId]
  )

  useEffect(() => {
    if (!registro) {
      setMaquinaId(maquinasSector[0]?.id || '')
      setFecha(getLocalDateISO())
      setObs('')
      setLineas([])
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    setMaquinaId(registro.maquinaId)
    setObs(registro.observaciones || '')
    setLineas(registro.lineas)
  }, [registro, machines, maquinasSector])

  const agregarDesdeCodigo = useCallback(
    async (raw: string) => {
      const t = raw.trim()
      if (!t) return
      setLookupLoading(true)
      try {
        const res = await lookupPaqueteRemanufactura(t)
        if (!res.ok) {
          toast.error(res.error)
          return
        }
        if (lineas.some((l) => l.id === res.paquete.id)) {
          toast.error('Este paquete ya está en la lista')
          return
        }
        setLineas((prev) => [...prev, { ...res.paquete }])
        setCodigo('')
      } finally {
        setLookupLoading(false)
      }
    },
    [lineas]
  )

  const onScanStable = useCallback(
    (text: string) => {
      void agregarDesdeCodigo(text)
    },
    [agregarDesdeCodigo]
  )

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!maquinaId || lineas.length === 0) {
      toast.error('Seleccione máquina y agregue al menos un paquete')
      return
    }
    setLoading(true)
    try {
      await saveRemanufacturaConsumoPaquetesQr({
        id: registro?.id,
        fecha,
        maquinaId,
        observaciones: obs,
        paqueteIds: lineas.map((l) => l.id),
        sector,
      })
      if (onDone) onDone()
      else {
        router.refresh()
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  const sumM3 = lineas.reduce((s, l) => s + parseFloat(l.mts3 || '0'), 0)

  return (
    <>
      <form onSubmit={onSubmit} className="mx-auto max-w-4xl space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Fecha</Label>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </div>
          <div>
            <Label>Máquina</Label>
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={maquinaId}
              onChange={(e) => setMaquinaId(e.target.value)}
              required
            >
              {maquinasSector.length === 0 ? (
                <option value="" disabled>
                  {maquinaSectorEmptyHint(maquinaSectorForModulo(moduloRm))}
                </option>
              ) : (
                maquinasSector.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                    {m.codigo ? ` (${m.codigo})` : ''}
                  </option>
                ))
              )}
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              Solo máquinas con sector «{maquinaSectorForRemanufactura(sector)}» en Maestros → Máquinas
            </p>
          </div>
        </div>
        <div>
          <Label>Observaciones</Label>
          <Input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Opcional" />
        </div>

        <div className="rounded-lg border border-border bg-muted/30 p-4">
          <Label className="text-base">Código de paquete (aserradero)</Label>
          <p className="mb-2 text-xs text-muted-foreground">
            Ingrese el código QR o la etiqueta del paquete producido en aserradero, o escanee el QR con la cámara.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Código o etiqueta..."
              className="flex-1"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void agregarDesdeCodigo(codigo)
                }
              }}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={lookupLoading}
                onClick={() => void agregarDesdeCodigo(codigo)}
              >
                {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                <span className="ml-1.5">Agregar</span>
              </Button>
              <Button type="button" variant="outline" onClick={() => setScanOpen(true)}>
                <QrCode className="mr-1.5 h-4 w-4" />
                Escanear QR
              </Button>
            </div>
          </div>
        </div>

        {lineas.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="dashboard-table-header-row">
                  <TableHead>Etiqueta / código</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead className="text-right">Piezas</TableHead>
                  <TableHead className="text-right">M³</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineas.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="max-w-[200px] truncate text-sm" title={l.etiqueta}>
                      <span className="font-mono text-xs text-muted-foreground">{l.codigoQr}</span>
                      <br />
                      <span className="text-foreground">{l.etiqueta}</span>
                    </TableCell>
                    <TableCell>{l.productoNombre ?? '—'}</TableCell>
                    <TableCell className="text-right">{l.cantidadPiezas}</TableCell>
                    <TableCell className="text-right">{formatNumberChile(parseFloat(l.mts3), 4)}</TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setLineas((prev) => prev.filter((x) => x.id !== l.id))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="border-t border-border px-4 py-2 text-right text-sm text-muted-foreground">
              Total estimado: <strong className="text-foreground">{formatNumberChile(sumM3, 4)}</strong> m³
            </div>
          </div>
        )}

        <Button type="submit" disabled={loading || lineas.length === 0}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar consumo
        </Button>
      </form>

      <PaqueteQrScanner open={scanOpen} onOpenChange={setScanOpen} onScan={onScanStable} />
    </>
  )
}
