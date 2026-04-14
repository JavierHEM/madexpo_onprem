'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveRemanufacturaConsumo } from '@/lib/actions/remanufactura'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { TURNOS, type RemanufacturaSectorId } from '@/lib/remanufactura-sectors'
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
  turno: string
  maquinaId: string
  productoId: string
  cantidadPiezas: number
  numeroPaquetes: number | null
  observaciones: string | null
}

export function RemanufacturaManualConsumoForm({
  sector,
  machines,
  productos,
  registro,
  variant = 'page',
  onSaved,
  onCancel,
  listPath,
}: {
  sector: RemanufacturaSectorId
  machines: M[]
  productos: P[]
  registro?: Edit | null
  variant?: 'page' | 'modal'
  onSaved?: () => void
  onCancel?: () => void
  listPath: string
}) {
  const router = useRouter()
  const [fecha, setFecha] = useState(getLocalDateISO())
  const [turno, setTurno] = useState('1')
  const [maquinaId, setMaquinaId] = useState('')
  const [productoId, setProductoId] = useState('')
  const [cantidadPiezas, setCantidadPiezas] = useState(0)
  const [numeroPaquetes, setNumeroPaquetes] = useState<number | ''>('')
  const [obs, setObs] = useState('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)

  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return productos.slice(0, 80)
    return productos
      .filter(
        (p) =>
          p.nombre.toLowerCase().includes(s) || (p.id && String(p.id).toLowerCase().includes(s))
      )
      .slice(0, 80)
  }, [productos, q])

  const producto = productos.find((p) => p.id === productoId)
  const m3 =
    producto && cantidadPiezas > 0
      ? cantidadPiezas * parseFloat(String(producto.mts3).replace(',', '.'))
      : 0

  useEffect(() => {
    if (!registro) {
      setMaquinaId(machines[0]?.id || '')
      setProductoId('')
      setCantidadPiezas(0)
      setNumeroPaquetes('')
      setObs('')
      setTurno('1')
      setFecha(getLocalDateISO())
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    setTurno(registro.turno || '1')
    setMaquinaId(registro.maquinaId)
    setProductoId(registro.productoId)
    setCantidadPiezas(registro.cantidadPiezas)
    setNumeroPaquetes(registro.numeroPaquetes ?? '')
    setObs(registro.observaciones || '')
  }, [registro, machines])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productoId || !maquinaId || cantidadPiezas <= 0) {
      toast.error('Complete máquina, producto y cantidad de piezas')
      return
    }
    setLoading(true)
    try {
      await saveRemanufacturaConsumo({
        id: registro?.id,
        sector,
        fecha,
        turno,
        maquinaId,
        productoId,
        cantidadPiezas,
        numeroPaquetes: numeroPaquetes === '' ? null : Number(numeroPaquetes),
        observaciones: obs.trim() || undefined,
      })
      if (onSaved) onSaved()
      else {
        router.push(listPath)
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
    else router.push(listPath)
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
            onChange={(e) => setTurno(e.target.value)}
            required
          >
            {TURNOS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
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
          {isModal && <option value="">Seleccione máquina</option>}
          {machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
              {m.codigo ? ` (${m.codigo})` : ''}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label>Producto (ingreso / madera seca bruta según maestro)</Label>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar producto..."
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
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Piezas</Label>
          <Input
            type="number"
            min={1}
            value={cantidadPiezas || ''}
            onChange={(e) => setCantidadPiezas(parseInt(e.target.value, 10) || 0)}
            required
          />
        </div>
        <div>
          <Label>Paquetes (opcional)</Label>
          <Input
            type="number"
            min={0}
            value={numeroPaquetes === '' ? '' : numeroPaquetes}
            onChange={(e) => {
              const v = e.target.value
              setNumeroPaquetes(v === '' ? '' : parseInt(v, 10) || 0)
            }}
            placeholder="Si aplica"
          />
        </div>
      </div>
      <div>
        <Label>m³ (estimado)</Label>
        <div className="flex h-10 items-center rounded-md border border-input bg-muted/30 px-3 text-sm">
          {cantidadPiezas > 0 && producto ? formatNumberChile(m3, 4) : '—'}
        </div>
      </div>
      <div>
        <Label>Observaciones</Label>
        <Input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Opcional" />
      </div>
      <div className={cn('flex gap-3', isModal && 'justify-end pt-2')}>
        <Button type="button" variant="outline" onClick={handleCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={loading}
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar consumo
        </Button>
      </div>
    </form>
  )
}
