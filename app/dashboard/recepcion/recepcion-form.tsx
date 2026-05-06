'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { saveRecepcion } from '@/lib/actions/recepciones'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type Prov = { id: string; nombre: string }
type Pred = { id: string; nombre: string; proveedorId: string | null }
type Trozo = { id: string; nombre: string; medida: string; mts3: string }

type RecepcionEdit = {
  id: string
  numeroGuia: string
  fecha: string
  proveedorId: string | null
  predioId: string | null
  patente: string | null
  chofer: string | null
  tipoMadera: string | null
  observaciones: string | null
  detalles: { trozoId: string; cantidad: number; cantidadRechazo: number }[]
}

function fmtMedida(m: string) {
  const s = String(m).trim()
  if (s.includes('"')) return s
  return `${s}"`
}

export function RecepcionForm({
  proveedores,
  predios,
  trozos,
  recepcion,
}: {
  proveedores: Prov[]
  predios: Pred[]
  trozos: Trozo[]
  recepcion?: RecepcionEdit | null
}) {
  const router = useRouter()
  const [numeroGuia, setNumeroGuia] = useState('')
  const [fecha, setFecha] = useState(getLocalDateISO())
  const [proveedorId, setProveedorId] = useState('')
  const [predioId, setPredioId] = useState('')
  const [patente, setPatente] = useState('')
  const [chofer, setChofer] = useState('')
  const [tipoMadera, setTipoMadera] = useState('')
  const [obs, setObs] = useState('')
  const [cant, setCant] = useState<Record<string, { ok: number; rej: number }>>({})
  const [loading, setLoading] = useState(false)

  const prediosFiltrados = useMemo(
    () => predios.filter((p) => !proveedorId || p.proveedorId === proveedorId),
    [predios, proveedorId]
  )

  useEffect(() => {
    if (!recepcion) {
      const init: Record<string, { ok: number; rej: number }> = {}
      trozos.forEach((t) => {
        init[t.id] = { ok: 0, rej: 0 }
      })
      setCant(init)
      return
    }
    setNumeroGuia(recepcion.numeroGuia)
    setFecha(recepcion.fecha.slice(0, 10))
    setProveedorId(recepcion.proveedorId || '')
    setPredioId(recepcion.predioId || '')
    setPatente(recepcion.patente || '')
    setChofer(recepcion.chofer || '')
    setTipoMadera(recepcion.tipoMadera || '')
    setObs(recepcion.observaciones || '')
    const map = new Map(recepcion.detalles.map((d) => [d.trozoId, d]))
    const init: Record<string, { ok: number; rej: number }> = {}
    trozos.forEach((t) => {
      const d = map.get(t.id)
      init[t.id] = { ok: d?.cantidad ?? 0, rej: d?.cantidadRechazo ?? 0 }
    })
    setCant(init)
  }, [recepcion, trozos])

  const sortedTrozos = [...trozos].sort((a, b) => parseFloat(a.medida) - parseFloat(b.medida))

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!proveedorId || !predioId) {
      toast.error('Seleccione proveedor y predio')
      return
    }
    const detalles = sortedTrozos.map((t) => {
      const c = cant[t.id] || { ok: 0, rej: 0 }
      const m = parseFloat(t.mts3.replace(',', '.'))
      return {
        trozoId: t.id,
        cantidad: c.ok,
        cantidadRechazo: c.rej,
        mts3: String(c.ok * m),
        mts3Rechazo: String(c.rej * m),
      }
    })
    if (!detalles.some((d) => d.cantidad > 0 || d.cantidadRechazo > 0)) {
      toast.error('Ingrese al menos una cantidad en algún trozo')
      return
    }
    setLoading(true)
    try {
      await saveRecepcion({
        id: recepcion?.id,
        numeroGuia,
        fecha,
        proveedorId,
        predioId,
        patente,
        chofer,
        tipoMadera,
        observaciones: obs,
        detalles,
      })
      router.push('/dashboard/recepcion')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-6xl space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label>N° Guía</Label>
          <Input
            value={numeroGuia}
            onChange={(e) => setNumeroGuia(e.target.value)}
            placeholder="123456"
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Fecha</Label>
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label>Patente</Label>
          <Input
            value={patente}
            onChange={(e) => setPatente(e.target.value)}
            placeholder="XX-XX-12"
          />
        </div>
        <div className="space-y-2">
          <Label>Chofer</Label>
          <Input
            value={chofer}
            onChange={(e) => setChofer(e.target.value)}
            placeholder="Nombre del Chofer"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Proveedor</Label>
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={proveedorId}
            onChange={(e) => {
              setProveedorId(e.target.value)
              setPredioId('')
            }}
            required
          >
            <option value="">Seleccione proveedor</option>
            {proveedores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Predio</Label>
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={predioId}
            onChange={(e) => setPredioId(e.target.value)}
            required
          >
            <option value="">Seleccione predio</option>
            {prediosFiltrados.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      <details className="rounded-lg border border-border bg-card/50 px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Opciones adicionales
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>Tipo madera</Label>
            <Input value={tipoMadera} onChange={(e) => setTipoMadera(e.target.value)} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Observaciones</Label>
            <Textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} />
          </div>
        </div>
      </details>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Detalle de Trozos</h2>
        <div className="max-h-[min(520px,70vh)] overflow-auto rounded-lg border border-border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur">
              <TableRow>
                <TableHead className="text-xs font-semibold uppercase text-muted-foreground">
                  Medida
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase text-muted-foreground">
                  Factor m³ JAS
                </TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  Cantidad
                </TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  m³ JAS
                </TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  Rechazo
                </TableHead>
                <TableHead className="text-center text-xs font-semibold uppercase text-muted-foreground">
                  m³ JAS rech.
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedTrozos.map((t) => {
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
                        className="mx-auto h-9 w-20 text-center"
                        value={c.ok}
                        onChange={(e) =>
                          setCant((prev) => ({
                            ...prev,
                            [t.id]: { ...c, ok: parseInt(e.target.value, 10) || 0 },
                          }))
                        }
                      />
                    </TableCell>
                    <TableCell className="text-center tabular-nums text-sm">
                      {formatNumberChile(m3ok, 4)}
                    </TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        min={0}
                        className="mx-auto h-9 w-20 text-center"
                        value={c.rej}
                        onChange={(e) =>
                          setCant((prev) => ({
                            ...prev,
                            [t.id]: { ...c, rej: parseInt(e.target.value, 10) || 0 },
                          }))
                        }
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
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={loading} className="bg-primary text-primary-foreground">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {recepcion ? 'Guardar cambios' : 'Registrar recepción'}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push('/dashboard/recepcion')}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
