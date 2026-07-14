'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SearchableCombobox } from '@/components/ui/searchable-combobox'
import {
  getMermaTotales,
  listCentrosCostoForMerma,
  upsertMerma,
} from '@/lib/actions/mermas'
import { getLocalDateISO } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import {
  type ModuloMaquina,
  type MaquinaConSector,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
  maquinasParaMerma,
} from '@/lib/maquina-sectores'
import { toast } from 'sonner'

export type MermaEditRow = {
  id: string
  centroCostoId: string | null
  maquinaId: string | null
  fecha: string
  totalM3: string
}

type CentroOpt = { id: string; label: string }

export function MermaFormDialog({
  open,
  onOpenChange,
  maquinas,
  centros: centrosProp,
  modulo,
  editing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  maquinas: MaquinaConSector[]
  /** Si no se pasa, se cargan desde el servidor al abrir. */
  centros?: CentroOpt[]
  modulo?: ModuloMaquina
  editing: MermaEditRow | null
}) {
  const router = useRouter()
  const [centros, setCentros] = useState<CentroOpt[]>(centrosProp ?? [])
  const [centroCostoId, setCentroCostoId] = useState('')
  const [maquinaId, setMaquinaId] = useState('')
  const [fecha, setFecha] = useState(getLocalDateISO())
  const [totalM3, setTotalM3] = useState('')
  const [pending, setPending] = useState(false)
  const [totalDia, setTotalDia] = useState('0')
  const [totalMes, setTotalMes] = useState('0')
  const [totalesLoading, setTotalesLoading] = useState(false)

  const maquinasFiltradas = useMemo(
    () => maquinasParaMerma(maquinas, modulo, editing?.maquinaId),
    [maquinas, modulo, editing?.maquinaId]
  )

  const sectorLabel = modulo ? maquinaSectorForModulo(modulo) : null

  const centroOptions = useMemo(
    () => centros.map((c) => ({ value: c.id, label: c.label })),
    [centros]
  )
  const maquinaOptions = useMemo(
    () => maquinasFiltradas.map((m) => ({ value: m.id, label: m.nombre })),
    [maquinasFiltradas]
  )

  useEffect(() => {
    if (centrosProp) setCentros(centrosProp)
  }, [centrosProp])

  useEffect(() => {
    if (!open) return
    if (editing) {
      setCentroCostoId(editing.centroCostoId ?? '')
      setMaquinaId(editing.maquinaId ?? '')
      setFecha(editing.fecha.slice(0, 10))
      setTotalM3(editing.totalM3.replace('.', ','))
    } else {
      setCentroCostoId('')
      setMaquinaId('')
      setFecha(getLocalDateISO())
      setTotalM3('')
    }
  }, [open, editing])

  useEffect(() => {
    if (!open || centrosProp) return
    let cancelled = false
    void listCentrosCostoForMerma()
      .then((rows) => {
        if (!cancelled) setCentros(rows.map((r) => ({ id: r.id, label: r.label })))
      })
      .catch(() => {
        if (!cancelled) toast.error('No se pudieron cargar los centros de costo')
      })
    return () => {
      cancelled = true
    }
  }, [open, centrosProp])

  useEffect(() => {
    if (!open || !fecha) return
    let cancelled = false
    setTotalesLoading(true)
    void getMermaTotales({
      fecha,
      maquinaId: maquinaId || null,
      centroCostoId: centroCostoId || null,
      excludeId: editing?.id ?? null,
    })
      .then((t) => {
        if (cancelled) return
        setTotalDia(t.totalDia)
        setTotalMes(t.totalMes)
      })
      .catch(() => {
        if (cancelled) return
        setTotalDia('0')
        setTotalMes('0')
      })
      .finally(() => {
        if (!cancelled) setTotalesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, fecha, maquinaId, centroCostoId, editing?.id])

  const previewDia = useMemo(() => {
    const base = parseFloat(totalDia) || 0
    const draft = parseFloat(String(totalM3).replace(',', '.')) || 0
    return base + draft
  }, [totalDia, totalM3])

  const previewMes = useMemo(() => {
    const base = parseFloat(totalMes) || 0
    const draft = parseFloat(String(totalM3).replace(',', '.')) || 0
    return base + draft
  }, [totalMes, totalM3])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    try {
      await upsertMerma({
        id: editing?.id,
        centroCostoId: centroCostoId || null,
        maquinaId: maquinaId || null,
        fecha,
        totalM3,
      })
      onOpenChange(false)
      router.refresh()
      toast.success(editing ? 'Merma actualizada' : 'Merma registrada')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-center">
            {editing ? 'Editar merma' : 'Registro de Mermas x Maquina'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[9rem_1fr]">
            <Label htmlFor="merma-centro">Centro de Costo</Label>
            <SearchableCombobox
              id="merma-centro"
              options={centroOptions}
              value={centroCostoId}
              onValueChange={setCentroCostoId}
              placeholder="Seleccionar centro de costo…"
              emptyText="No hay centros de costo"
              required
            />
          </div>

          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[9rem_1fr]">
            <Label htmlFor="merma-maquina">
              Listado Maquinas
              {sectorLabel ? (
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  {sectorLabel}
                </span>
              ) : null}
            </Label>
            <div>
              <SearchableCombobox
                id="merma-maquina"
                options={maquinaOptions}
                value={maquinaId}
                onValueChange={setMaquinaId}
                placeholder={
                  maquinasFiltradas.length === 0 && modulo
                    ? maquinaSectorEmptyHint(maquinaSectorForModulo(modulo))
                    : 'Seleccionar máquina…'
                }
                emptyText={
                  modulo
                    ? maquinaSectorEmptyHint(maquinaSectorForModulo(modulo))
                    : 'No hay máquinas'
                }
                required
              />
              {modulo && maquinasFiltradas.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {maquinaSectorEmptyHint(maquinaSectorForModulo(modulo))}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[9rem_1fr]">
            <Label htmlFor="merma-fecha">Fecha</Label>
            <Input
              id="merma-fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[9rem_1fr]">
            <Label htmlFor="merma-total">Total M3 Merma</Label>
            <Input
              id="merma-total"
              value={totalM3}
              onChange={(e) => setTotalM3(e.target.value)}
              inputMode="decimal"
              placeholder="0,000"
              required
            />
          </div>

          <div className="rounded-md border border-border bg-muted/40 px-4 py-3">
            <p className="mb-2 text-base font-semibold">Reportes</p>
            <div className="space-y-1 text-sm text-muted-foreground">
              <p>
                Total x dia:{' '}
                <span className="font-mono font-medium text-foreground">
                  {totalesLoading ? '…' : formatNumberChile(previewDia, 3)}
                </span>
              </p>
              <p>
                Total acumulado mes:{' '}
                <span className="font-mono font-medium text-foreground">
                  {totalesLoading ? '…' : formatNumberChile(previewMes, 3)}
                </span>
              </p>
            </div>
          </div>

          <Button type="submit" disabled={pending} className="w-full bg-primary sm:w-auto">
            {pending ? 'Guardando…' : 'Guardar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
