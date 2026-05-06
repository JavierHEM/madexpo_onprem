'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { saveAserrioConsumo } from '@/lib/actions/aserrio'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

type T = { id: string; medida: string; mts3: string }
type Edit = { id: string; fecha: string; entradas: { trozoId: string; cantidad: number }[] }

export function ConsumoForm({
  trozos,
  registro,
  onDone,
}: {
  trozos: T[]
  registro?: Edit | null
  /** Si se pasa (vista consumo inline), no redirige tras guardar. */
  onDone?: () => void
}) {
  const router = useRouter()
  const [fecha, setFecha] = useState(getLocalDateISO())
  const [qty, setQty] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)

  const sorted = [...trozos].sort((a, b) => parseFloat(a.medida) - parseFloat(b.medida))

  useEffect(() => {
    if (!registro) {
      const z: Record<string, number> = {}
      trozos.forEach((t) => {
        z[t.id] = 0
      })
      setQty(z)
      return
    }
    setFecha(registro.fecha.slice(0, 10))
    const m = new Map(registro.entradas.map((e) => [e.trozoId, e.cantidad]))
    const z: Record<string, number> = {}
    trozos.forEach((t) => {
      z[t.id] = m.get(t.id) ?? 0
    })
    setQty(z)
  }, [registro, trozos])

  const totalPzas = sorted.reduce((s, t) => s + (qty[t.id] || 0), 0)
  const totalM3 = sorted.reduce((s, t) => s + (qty[t.id] || 0) * parseFloat(t.mts3.replace(',', '.')), 0)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cantidades = sorted.map((t) => ({ trozoId: t.id, cantidad: qty[t.id] || 0 }))
    setLoading(true)
    try {
      await saveAserrioConsumo({ id: registro?.id, fecha, cantidades })
      await router.refresh()
      onDone?.()
      if (!onDone) {
        router.push('/dashboard/aserrio/consumo')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="mb-3 text-sm text-muted-foreground">
          Ingrese la cantidad por cada medida. El volumen en m³ JAS se calcula automáticamente (factor del maestro de
          trozos).
        </p>
        <Label>Fecha</Label>
        <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required className="max-w-xs" />
      </div>
      <p className="text-sm text-muted-foreground">
        Total piezas: <strong>{totalPzas}</strong> · m³ JAS: <strong>{formatNumberChile(totalM3, 3)}</strong>
      </p>
      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Medida</TableHead>
              <TableHead>Factor m³ JAS</TableHead>
              <TableHead>Cantidad</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((t) => (
              <TableRow key={t.id}>
                <TableCell>{t.medida}&quot;</TableCell>
                <TableCell>{formatNumberChile(t.mts3)}</TableCell>
                <TableCell>
                  <Input
                    type="number"
                    min={0}
                    className="w-28"
                    value={qty[t.id] ?? 0}
                    onChange={(e) =>
                      setQty((p) => ({ ...p, [t.id]: parseInt(e.target.value, 10) || 0 }))
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex gap-3">
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar consumo
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => (onDone ? onDone() : router.push('/dashboard/aserrio/consumo'))}
        >
          Cancelar
        </Button>
      </div>
    </form>
  )
}
