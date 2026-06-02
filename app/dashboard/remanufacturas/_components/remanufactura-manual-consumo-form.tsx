'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ProductoSearchSelect } from '@/components/productos/producto-search-select'
import { saveRemanufacturaConsumo } from '@/lib/actions/remanufactura'
import type { ProductoSelectOption } from '@/lib/producto-select-types'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import {
  filterMaquinasByModulo,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
} from '@/lib/maquina-sectores'
import { TURNOS, type RemanufacturaSectorId } from '@/lib/remanufactura-sectors'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }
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
  registro,
  variant = 'page',
  onSaved,
  onCancel,
  listPath,
}: {
  sector: RemanufacturaSectorId
  machines: M[]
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
  const [selectedProduct, setSelectedProduct] = useState<ProductoSelectOption | null>(null)
  const [loading, setLoading] = useState(false)

  const m3 =
    selectedProduct && cantidadPiezas > 0
      ? cantidadPiezas * parseFloat(String(selectedProduct.mts3).replace(',', '.'))
      : 0

  const moduloRm = sector === 1 ? 'remanufactura-1' : 'remanufactura-2'
  const maquinasSector = useMemo(
    () => filterMaquinasByModulo(machines, moduloRm, registro?.maquinaId),
    [machines, moduloRm, registro?.maquinaId]
  )

  useEffect(() => {
    if (!registro) {
      setMaquinaId(maquinasSector[0]?.id || '')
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
  }, [registro, maquinasSector])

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
          Solo máquinas con sector «{maquinaSectorForModulo(moduloRm)}» en Maestros → Máquinas
        </p>
      </div>
      <ProductoSearchSelect
        label="Producto (ingreso / madera seca bruta según maestro)"
        value={productoId}
        onValueChange={(id, product) => {
          setProductoId(id)
          setSelectedProduct(product)
        }}
        required
      />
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
          {cantidadPiezas > 0 && selectedProduct ? formatNumberChile(m3, 4) : '—'}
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
