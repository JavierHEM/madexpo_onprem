'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveAserrioProduccion } from '@/lib/actions/aserrio'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }
type P = {
  id: string
  nombre: string
  mts3: string
  piezasPorPaquete: number | null
  subcategoriaNombre: string | null
}

type Edit = {
  id: string
  fecha: string
  turno: 'dia' | 'tarde'
  maquinaId: string | null
  productoId: string | null
  cantidad: number
  motivo: string | null
}

export function ProduccionForm({
  machines,
  productos,
  registro,
  variant = 'page',
  onSaved,
  onCancel,
}: {
  machines: M[]
  productos: P[]
  registro?: Edit | null
  variant?: 'page' | 'modal'
  onSaved?: () => void
  onCancel?: () => void
}) {
  const router = useRouter()
  const [fecha, setFecha] = useState(getLocalDateISO())
  const [turno, setTurno] = useState<'dia' | 'tarde'>('dia')
  const [maquinaId, setMaquinaId] = useState('')
  const [productoId, setProductoId] = useState('')
  const [cantidad, setCantidad] = useState(0)
  const [motivo, setMotivo] = useState('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)

  const sectorAserradero = useMemo(() => {
    const f = machines.filter((m) => (m.sector || '').toUpperCase().includes('ASERR'))
    return f.length ? f : machines
  }, [machines])

  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return productos.slice(0, 80)
    return productos
      .filter(
        (p) =>
          p.nombre.toLowerCase().includes(s) ||
          (p.id && String(p.id).toLowerCase().includes(s))
      )
      .slice(0, 80)
  }, [productos, q])

  const producto = productos.find((p) => p.id === productoId)
  const m3 =
    producto && cantidad > 0 ? cantidad * parseFloat(producto.mts3.replace(',', '.')) : 0
  const ppp = producto?.piezasPorPaquete ?? null
  const requiereMotivo = ppp != null && cantidad > 0 && cantidad < ppp
  const invalidoMayor = ppp != null && cantidad > ppp

  useEffect(() => {
    if (!registro) {
      if (variant === 'modal') {
        setMaquinaId('')
      } else {
        setMaquinaId(sectorAserradero[0]?.id || machines[0]?.id || '')
      }
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    setTurno(registro.turno)
    setMaquinaId(registro.maquinaId || '')
    setProductoId(registro.productoId || '')
    setCantidad(registro.cantidad)
    setMotivo(registro.motivo || '')
  }, [registro, machines, sectorAserradero, variant])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productoId || !maquinaId) {
      toast.error('Seleccione máquina y producto')
      return
    }
    if (invalidoMayor || (requiereMotivo && !motivo.trim())) return
    setLoading(true)
    try {
      await saveAserrioProduccion({
        id: registro?.id,
        fecha,
        turno,
        maquinaId,
        productoId,
        cantidad,
        motivo: motivo || undefined,
      })
      if (onSaved) {
        onSaved()
      } else {
        router.push('/dashboard/aserrio/produccion')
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
    else router.push('/dashboard/aserrio/produccion')
  }

  const isModal = variant === 'modal'

  return (
    <form
      onSubmit={onSubmit}
      className={cn(isModal ? 'space-y-4' : 'mx-auto max-w-xl space-y-4')}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Fecha</Label>
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </div>
        <div>
          <Label>Turno</Label>
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={turno}
            onChange={(e) => setTurno(e.target.value as 'dia' | 'tarde')}
          >
            <option value="dia">Día</option>
            <option value="tarde">Noche</option>
          </select>
        </div>
      </div>
      <div>
        <Label>Máquina</Label>
        <select
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={maquinaId}
          onChange={(e) => setMaquinaId(e.target.value)}
          required
        >
          {isModal && (
            <option value="">
              Seleccione máquina
            </option>
          )}
          {sectorAserradero.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
              {m.codigo ? ` (${m.codigo})` : ''}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">Máquinas del sector Aserradero</p>
      </div>
      <div>
        <Label>Producción: salida</Label>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar producto por nombre o código..."
          className="mb-2"
        />
        <select
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={productoId}
          onChange={(e) => setProductoId(e.target.value)}
          required
        >
          <option value="">—</option>
          {filtrados.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <div className="flex flex-col gap-2">
            <Label>Cantidad (piezas)</Label>
            <Input
              type="number"
              min={1}
              value={cantidad || ''}
              onChange={(e) => setCantidad(parseInt(e.target.value, 10) || 0)}
              required
              className="h-10"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>m³</Label>
            <div className="flex h-10 items-center rounded-md border border-input bg-muted/30 px-3 text-sm">
              {cantidad > 0 && producto ? formatNumberChile(m3, 4) : '—'}
            </div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground sm:pl-0">
          Volumen del producto × cantidad (desde tabla producto)
        </p>
      </div>
      {ppp != null && (
        <p className="text-sm text-muted-foreground">
          Piezas por paquete estándar: <strong>{ppp}</strong>
          {requiereMotivo && (
            <span className="block text-destructive">Debe indicar motivo si la cantidad es menor.</span>
          )}
          {invalidoMayor && (
            <span className="block text-destructive">La cantidad no puede superar {ppp}.</span>
          )}
        </p>
      )}
      {requiereMotivo && (
        <div>
          <Label>Motivo</Label>
          <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} required={requiereMotivo} />
        </div>
      )}
      {!isModal && (
        <p className="text-sm">
          Volumen salida: <strong>{formatNumberChile(m3, 4)}</strong> m³
        </p>
      )}
      <div className={cn('flex gap-3', isModal && 'justify-end pt-2')}>
        <Button type="button" variant="outline" onClick={handleCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={loading || invalidoMayor || (requiereMotivo && !motivo.trim())}
          className={cn(isModal && 'bg-primary text-primary-foreground hover:bg-primary/90')}
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isModal ? 'Crear Salida' : 'Guardar producción'}
        </Button>
      </div>
    </form>
  )
}
