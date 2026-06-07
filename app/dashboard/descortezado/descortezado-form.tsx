'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { saveDescortezado } from '@/lib/actions/descortezado'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  filterMaquinasByModulo,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
} from '@/lib/maquina-sectores'
import { toast } from 'sonner'

type M = { id: string; nombre: string; sector: string | null; codigo?: string | null }
type T = { id: string; nombre: string; medida: string; mts3: string }

type Edit = {
  id: string
  fecha: string
  maquinaId: string | null
  m3RechazoManual?: string
  detalles: { trozoId: string; cantidad: number; cantidadRechazo: number }[]
}

function fmtMedida(m: string) {
  const s = String(m).trim()
  if (s.includes('"')) return s
  return `${s}"`
}

export function DescortezadoForm({
  machines,
  trozos,
  registro,
  variant = 'page',
  onSaved,
  onCancel,
}: {
  machines: M[]
  trozos: T[]
  registro?: Edit | null
  variant?: 'page' | 'modal'
  onSaved?: () => void
  onCancel?: () => void
}) {
  const router = useRouter()
  const [fecha, setFecha] = useState(getLocalDateISO())
  const maquinasSector = useMemo(
    () => filterMaquinasByModulo(machines, 'descortezado', registro?.maquinaId),
    [machines, registro?.maquinaId]
  )
  const [maquinaId, setMaquinaId] = useState(maquinasSector[0]?.id || '')
  const [cant, setCant] = useState<Record<string, { ok: number; rej: number }>>({})
  const [m3RechazoManual, setM3RechazoManual] = useState('')
  const [loading, setLoading] = useState(false)

  const sorted = [...trozos].sort((a, b) => parseFloat(a.medida) - parseFloat(b.medida))

  useEffect(() => {
    if (!registro) {
      const i: Record<string, { ok: number; rej: number }> = {}
      trozos.forEach((t) => {
        i[t.id] = { ok: 0, rej: 0 }
      })
      setCant(i)
      setM3RechazoManual('')
      if (variant === 'page') setMaquinaId(maquinasSector[0]?.id || '')
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    setMaquinaId(registro.maquinaId || maquinasSector[0]?.id || '')
    setM3RechazoManual(registro.m3RechazoManual ?? '')
    const m = new Map(registro.detalles.map((d) => [d.trozoId, d]))
    const i: Record<string, { ok: number; rej: number }> = {}
    trozos.forEach((t) => {
      const d = m.get(t.id)
      i[t.id] = { ok: d?.cantidad ?? 0, rej: d?.cantidadRechazo ?? 0 }
    })
    setCant(i)
  }, [registro, trozos, maquinasSector, variant])

  const totalCantidad = sorted.reduce((s, t) => s + (cant[t.id]?.ok ?? 0), 0)
  const totalRechazoPiezas = sorted.reduce((s, t) => s + (cant[t.id]?.rej ?? 0), 0)
  const totalM3 = sorted.reduce((s, t) => {
    const c = cant[t.id] || { ok: 0, rej: 0 }
    const m = parseFloat(t.mts3.replace(',', '.'))
    return s + c.ok * m
  }, 0)
  const totalM3RechazoSistema = sorted.reduce((s, t) => {
    const c = cant[t.id] || { ok: 0, rej: 0 }
    const m = parseFloat(t.mts3.replace(',', '.'))
    return s + c.rej * m
  }, 0)
  const m3RechazoManualNum = parseFloat(m3RechazoManual.replace(',', '.')) || 0
  const totalM3Rechazo = totalM3RechazoSistema + m3RechazoManualNum

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const detalles = sorted.map((t) => {
      const c = cant[t.id] || { ok: 0, rej: 0 }
      return { trozoId: t.id, cantidad: c.ok, cantidadRechazo: c.rej }
    })
    if (!detalles.some((d) => d.cantidad > 0 || d.cantidadRechazo > 0) && m3RechazoManualNum <= 0) {
      toast.error('Ingrese al menos cantidad, rechazo por sistema o rechazo manual (m³ JAS)')
      return
    }
    setLoading(true)
    try {
      await saveDescortezado({
        id: registro?.id,
        fecha,
        maquinaId,
        m3RechazoManual: m3RechazoManualNum,
        detalles,
      })
      if (onSaved) onSaved()
      else {
        router.push('/dashboard/descortezado')
        router.refresh()
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  function handleCancel() {
    if (onCancel) onCancel()
    else router.push('/dashboard/descortezado')
  }

  const isModal = variant === 'modal'

  return (
    <form onSubmit={onSubmit} className={cn('space-y-6', !isModal && 'mx-auto max-w-6xl')}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Fecha</Label>
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label>Máquina</Label>
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={maquinaId}
            onChange={(e) => setMaquinaId(e.target.value)}
            required
          >
            {maquinasSector.length === 0 ? (
              <option value="" disabled>
                {maquinaSectorEmptyHint(maquinaSectorForModulo('descortezado'))}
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
          <p className="text-xs text-muted-foreground">
            Solo máquinas con sector «{maquinaSectorForModulo('descortezado')}» en Maestros → Máquinas
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          Detalle de Trozos (cantidad y rechazo por diámetro)
        </h2>
        <div className="max-h-[min(60vh,520px)] overflow-auto rounded-lg border border-border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur">
              <TableRow>
                <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Medida</TableHead>
                <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Factor m³ JAS</TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  Cantidad
                </TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">m³ JAS</TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  Cant. rechazo (sistema)
                </TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  m³ JAS rechazo
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((t) => {
                const c = cant[t.id] || { ok: 0, rej: 0 }
                const factor = parseFloat(t.mts3.replace(',', '.'))
                const m3ok = c.ok * factor
                const m3rej = c.rej * factor
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{fmtMedida(t.medida)}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {formatNumberChile(factor, 5)}
                    </TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        min={0}
                        className="mx-auto h-8 w-20 text-center text-sm"
                        value={c.ok}
                        onChange={(e) =>
                          setCant((p) => ({
                            ...p,
                            [t.id]: { ...c, ok: parseInt(e.target.value, 10) || 0 },
                          }))
                        }
                      />
                    </TableCell>
                    <TableCell className="text-center text-sm tabular-nums">{formatNumberChile(m3ok, 4)}</TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        min={0}
                        className="mx-auto h-8 w-20 text-center text-sm"
                        value={c.rej}
                        onChange={(e) =>
                          setCant((p) => ({
                            ...p,
                            [t.id]: { ...c, rej: parseInt(e.target.value, 10) || 0 },
                          }))
                        }
                        title="Rechazo por sistema (curvatura, sobre diámetro, etc.)"
                      />
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-center text-sm tabular-nums',
                        m3rej > 0 && 'font-medium text-red-500 dark:text-red-400'
                      )}
                    >
                      {formatNumberChile(m3rej, 5)}
                    </TableCell>
                  </TableRow>
                )
              })}
              <TableRow className="border-t-2 border-border bg-muted/40 font-semibold">
                <TableCell colSpan={2}>Totales</TableCell>
                <TableCell className="text-center">{totalCantidad}</TableCell>
                <TableCell className="text-center">{formatNumberChile(totalM3, 1)} m³ JAS</TableCell>
                <TableCell className="text-center">{totalRechazoPiezas}</TableCell>
                <TableCell className="text-center">{formatNumberChile(totalM3RechazoSistema, 1)} m³ JAS</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Rechazo manual</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Ingrese m³ JAS rechazados sin detallar cantidad de trozos ni diámetro (complementa el rechazo por
            sistema).
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 max-w-xl">
          <div className="space-y-2">
            <Label htmlFor="m3RechazoManual">Rechazo manual (m³ JAS)</Label>
            <Input
              id="m3RechazoManual"
              type="number"
              min={0}
              step="0.001"
              placeholder="0"
              value={m3RechazoManual}
              onChange={(e) => setM3RechazoManual(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Total rechazo (sistema + manual)</Label>
            <p className="flex h-10 items-center text-sm font-semibold tabular-nums">
              {formatNumberChile(totalM3Rechazo, 3)} m³ JAS
            </p>
          </div>
        </div>
      </div>

      <div className={cn('flex gap-3', isModal && 'justify-end')}>
        <Button type="button" variant="outline" onClick={handleCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={
            loading ||
            (totalCantidad === 0 && totalRechazoPiezas === 0 && m3RechazoManualNum <= 0)
          }
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {registro ? 'Guardar cambios' : 'Registrar Descortezado'}
        </Button>
      </div>
    </form>
  )
}
