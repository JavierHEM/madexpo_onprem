'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ProductoSearchSelect } from '@/components/productos/producto-search-select'
import { saveRemanufacturaProduccion } from '@/lib/actions/remanufactura'
import type { ProductoSelectOption } from '@/lib/producto-select-types'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import {
  filterMaquinasByModulo,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
} from '@/lib/maquina-sectores'
import {
  TURNOS_PRODUCCION,
  normalizeTurnoProduccionValue,
  type RemanufacturaSectorId,
} from '@/lib/remanufactura-sectors'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type M = { id: string; nombre: string; sector: string | null; codigo: string | null }
type Edit = {
  id: string
  fecha: string
  turno: string
  maquinaId: string | null
  productoId: string | null
  cantidad: number
  numeroPaquetes: number | null
}

export function RemanufacturaSectorProduccionForm({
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
  const [turno, setTurno] = useState('dia')
  const [maquinaId, setMaquinaId] = useState('')
  const [productoId, setProductoId] = useState('')
  const [cantidad, setCantidad] = useState(0)
  const [numeroPaquetes, setNumeroPaquetes] = useState<number | ''>('')
  const [selectedProduct, setSelectedProduct] = useState<ProductoSelectOption | null>(null)
  const [loading, setLoading] = useState(false)

  const m3 =
    selectedProduct && cantidad > 0
      ? cantidad * parseFloat(String(selectedProduct.mts3).replace(',', '.'))
      : 0
  const ppp = selectedProduct?.piezasPorPaquete ?? null
  const invalidoMayor = ppp != null && cantidad > ppp

  const moduloRm = sector === 1 ? 'remanufactura-1' : 'remanufactura-2'
  const maquinasSector = useMemo(
    () => filterMaquinasByModulo(machines, moduloRm, registro?.maquinaId),
    [machines, moduloRm, registro?.maquinaId]
  )

  useEffect(() => {
    if (!registro) {
      setMaquinaId(maquinasSector[0]?.id || '')
      setProductoId('')
      setCantidad(0)
      setNumeroPaquetes('')
      setTurno('dia')
      setFecha(getLocalDateISO())
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    setTurno(normalizeTurnoProduccionValue(registro.turno))
    setMaquinaId(registro.maquinaId || '')
    setProductoId(registro.productoId || '')
    setCantidad(registro.cantidad)
    setNumeroPaquetes(registro.numeroPaquetes ?? '')
  }, [registro, maquinasSector])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productoId || !maquinaId) {
      toast.error('Seleccione máquina y producto')
      return
    }
    if (invalidoMayor) return
    setLoading(true)
    try {
      await saveRemanufacturaProduccion({
        id: registro?.id,
        sector,
        fecha,
        turno,
        maquinaId,
        productoId,
        cantidad,
        numeroPaquetes: numeroPaquetes === '' ? null : Number(numeroPaquetes),
      })
      if (onSaved) {
        onSaved()
      } else {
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
            {TURNOS_PRODUCCION.map((t) => (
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
        label="Producto (salida)"
        value={productoId}
        onValueChange={(id, product) => {
          setProductoId(id)
          setSelectedProduct(product)
        }}
        required
      />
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
            className="h-10"
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label>m³</Label>
        <div className="flex h-10 items-center rounded-md border border-input bg-muted/30 px-3 text-sm">
          {cantidad > 0 && selectedProduct ? formatNumberChile(m3, 4) : '—'}
        </div>
      </div>
      {ppp != null && (
        <p className="text-sm text-muted-foreground">
          Piezas por paquete estándar: <strong>{ppp}</strong>
          {invalidoMayor && (
            <span className="block text-destructive">La cantidad no puede superar {ppp}.</span>
          )}
        </p>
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
          disabled={loading || invalidoMayor}
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isModal ? 'Guardar' : 'Guardar producción'}
        </Button>
      </div>
    </form>
  )
}
