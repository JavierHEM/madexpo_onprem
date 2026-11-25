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
import { formatPesosCL } from '@/lib/recepcion-valorizado-report'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type Prov = { id: string; nombre: string; precioM3Jas: number }
type ExtraDraft = { localId: string; concepto: string; monto: string }
type Pred = {
  id: string
  nombre: string
  proveedorId: string | null
  rol: string
  certificacion: string
}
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
  montoBono: number
  montoFlete: number
  extras: { concepto: string; monto: number }[]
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
  const [montoBono, setMontoBono] = useState('0')
  const [montoFlete, setMontoFlete] = useState('0')
  const [extras, setExtras] = useState<ExtraDraft[]>([])
  const [cant, setCant] = useState<Record<string, { ok: number; rej: number }>>({})
  const [loading, setLoading] = useState(false)

  const predioSel = useMemo(() => predios.find((p) => p.id === predioId) ?? null, [predios, predioId])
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
      setMontoBono('0')
      setMontoFlete('0')
      setExtras([])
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
    setMontoBono(String(recepcion.montoBono ?? 0))
    setMontoFlete(String(recepcion.montoFlete ?? 0))
    setExtras(
      (recepcion.extras ?? []).map((extra, index) => ({
        localId: `${recepcion.id}-${index}`,
        concepto: extra.concepto,
        monto: String(extra.monto),
      }))
    )
    const map = new Map(recepcion.detalles.map((d) => [d.trozoId, d]))
    const init: Record<string, { ok: number; rej: number }> = {}
    trozos.forEach((t) => {
      const d = map.get(t.id)
      init[t.id] = { ok: d?.cantidad ?? 0, rej: d?.cantidadRechazo ?? 0 }
    })
    setCant(init)
  }, [recepcion, trozos])

  const sortedTrozos = [...trozos].sort((a, b) => parseFloat(a.medida) - parseFloat(b.medida))
  const precioM3Jas = proveedores.find((p) => p.id === proveedorId)?.precioM3Jas ?? 0
  const m3Aceptado = sortedTrozos.reduce((sum, t) => {
    const c = cant[t.id] || { ok: 0, rej: 0 }
    const factor = parseFloat(t.mts3.replace(',', '.')) || 0
    return sum + c.ok * factor
  }, 0)
  const extrasClp = extras.reduce((sum, extra) => sum + (Number(extra.monto) || 0), 0)
  const montoEstimado = Math.round(
    m3Aceptado * precioM3Jas + (Number(montoBono) || 0) + (Number(montoFlete) || 0) + extrasClp
  )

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
    const bono = Number(montoBono)
    const flete = Number(montoFlete)
    if (!Number.isFinite(bono) || bono < 0 || !Number.isFinite(flete) || flete < 0) {
      toast.error('Bono y flete deben ser montos en pesos, cero o mayores')
      return
    }
    const extrasPayload: { concepto: string; monto: number }[] = []
    for (const extra of extras) {
      const concepto = extra.concepto.trim()
      const monto = Number(extra.monto)
      if (!concepto && (!extra.monto || monto === 0)) continue
      if (!concepto || !Number.isFinite(monto) || monto < 0) {
        toast.error('Cada extra necesita concepto y un monto en pesos')
        return
      }
      extrasPayload.push({ concepto, monto })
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
        montoBono: bono,
        montoFlete: flete,
        extras: extrasPayload,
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
        <div className="space-y-2">
          <Label>Rol del predio</Label>
          <Input
            value={predioSel?.rol ?? ''}
            readOnly
            tabIndex={-1}
            className="cursor-default bg-muted/40"
            placeholder="Se completa al elegir el predio"
          />
        </div>
        <div className="space-y-2">
          <Label>Certificación del predio</Label>
          <Input
            value={predioSel?.certificacion ?? ''}
            readOnly
            tabIndex={-1}
            className="cursor-default bg-muted/40"
            placeholder="Se completa al elegir el predio"
          />
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Valorización de la guía</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Precio pactado vigente hoy:{' '}
            <span className="font-medium text-foreground">{formatPesosCL(precioM3Jas)} / m³ JAS</span>
            . Bono, flete y extras son de esta recepción y pueden cambiar en la siguiente.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Bono (CLP)</Label>
            <Input
              type="number"
              min={0}
              step={1}
              value={montoBono}
              onChange={(e) => setMontoBono(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Flete (CLP)</Label>
            <Input
              type="number"
              min={0}
              step={1}
              value={montoFlete}
              onChange={(e) => setMontoFlete(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label>Extras</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setExtras((prev) => [
                  ...prev,
                  { localId: `${Date.now()}-${prev.length}`, concepto: '', monto: '' },
                ])
              }
            >
              Agregar extra
            </Button>
          </div>
          {extras.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin extras en esta guía.</p>
          ) : (
            <div className="space-y-2">
              {extras.map((extra) => (
                <div key={extra.localId} className="flex flex-wrap items-center gap-2">
                  <Input
                    className="min-w-[12rem] flex-1"
                    placeholder="Concepto"
                    value={extra.concepto}
                    onChange={(e) =>
                      setExtras((prev) =>
                        prev.map((row) =>
                          row.localId === extra.localId ? { ...row, concepto: e.target.value } : row
                        )
                      )
                    }
                  />
                  <Input
                    className="w-36"
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Monto"
                    value={extra.monto}
                    onChange={(e) =>
                      setExtras((prev) =>
                        prev.map((row) =>
                          row.localId === extra.localId ? { ...row, monto: e.target.value } : row
                        )
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setExtras((prev) => prev.filter((row) => row.localId !== extra.localId))}
                  >
                    Quitar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
        <p className="text-sm text-foreground">
          m³ JAS aceptados {formatNumberChile(m3Aceptado, 3)} · Estimado de esta guía{' '}
          <span className="font-semibold">{formatPesosCL(montoEstimado)}</span>
        </p>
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
