'use client'

import {
  filterMaquinasByModulo,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
} from '@/lib/maquina-sectores'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ProductoSearchSelect } from '@/components/productos/producto-search-select'
import { saveAserrioProduccion } from '@/lib/actions/aserrio'
import {
  ASERRIO_PRODUCCION_MOTIVOS,
  isAserrioProduccionMotivo,
} from '@/lib/aserrio-produccion-motivos'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import type { ProductoSelectOption } from '@/lib/producto-select-types'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }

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
  registro,
  variant = 'page',
  onSaved,
  onCancel,
}: {
  machines: M[]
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
  const [selectedProduct, setSelectedProduct] = useState<ProductoSelectOption | null>(null)
  const [cantidad, setCantidad] = useState(0)
  const [motivo, setMotivo] = useState('')
  const [loading, setLoading] = useState(false)

  const maquinasSector = useMemo(
    () => filterMaquinasByModulo(machines, 'aserradero', registro?.maquinaId),
    [machines, registro?.maquinaId]
  )

  const m3 =
    selectedProduct && cantidad > 0
      ? cantidad * parseFloat(selectedProduct.mts3.replace(',', '.'))
      : 0
  const ppp = selectedProduct?.piezasPorPaquete ?? null
  const requiereMotivo = ppp != null && cantidad > 0 && cantidad < ppp
  const invalidoMayor = ppp != null && cantidad > ppp
  const motivoValido = !requiereMotivo || isAserrioProduccionMotivo(motivo)

  useEffect(() => {
    if (!requiereMotivo) setMotivo('')
  }, [requiereMotivo])

  useEffect(() => {
    if (!registro) {
      if (variant === 'modal') {
        setMaquinaId('')
      } else {
        setMaquinaId(maquinasSector[0]?.id || '')
      }
      setProductoId('')
      setSelectedProduct(null)
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    setTurno(registro.turno)
    setMaquinaId(registro.maquinaId || '')
    setProductoId(registro.productoId || '')
    setCantidad(registro.cantidad)
    const m = registro.motivo?.trim() ?? ''
    setMotivo(m && isAserrioProduccionMotivo(m) ? m : '')
  }, [registro, machines, maquinasSector, variant])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productoId || !maquinaId) {
      toast.error('Seleccione máquina y producto')
      return
    }
    if (invalidoMayor || (requiereMotivo && !isAserrioProduccionMotivo(motivo))) return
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
          {isModal && <option value="">Seleccione máquina</option>}
          {maquinasSector.length === 0 ? (
            <option value="" disabled>
              {maquinaSectorEmptyHint(maquinaSectorForModulo('aserradero'))}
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
          Solo máquinas con sector «{maquinaSectorForModulo('aserradero')}» en Maestros → Máquinas
        </p>
      </div>
      <ProductoSearchSelect
        label="Producción: salida"
        value={productoId}
        onValueChange={(id, product) => {
          setProductoId(id)
          setSelectedProduct(product)
        }}
        required
      />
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
              {cantidad > 0 && selectedProduct ? formatNumberChile(m3, 4) : '—'}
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
            <span className="block text-destructive">Debe seleccionar un motivo si la cantidad es menor.</span>
          )}
          {invalidoMayor && (
            <span className="block text-destructive">La cantidad no puede superar {ppp}.</span>
          )}
        </p>
      )}
      {requiereMotivo && (
        <div>
          <Label>Motivo</Label>
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            required
          >
            <option value="">— Seleccione motivo —</option>
            {ASERRIO_PRODUCCION_MOTIVOS.map((opcion) => (
              <option key={opcion} value={opcion}>
                {opcion}
              </option>
            ))}
          </select>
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
          disabled={loading || invalidoMayor || !motivoValido}
          className={cn(isModal && 'bg-primary text-primary-foreground hover:bg-primary/90')}
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isModal ? 'Crear Salida' : 'Guardar producción'}
        </Button>
      </div>
    </form>
  )
}
