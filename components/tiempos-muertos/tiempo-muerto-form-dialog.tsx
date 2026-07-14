'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SearchableCombobox } from '@/components/ui/searchable-combobox'
import { upsertTiempoMuerto } from '@/lib/actions/tiempos-muertos'
import { nowDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/date'
import {
  type ModuloMaquina,
  type MaquinaConSector,
  maquinaSectorEmptyHint,
  maquinaSectorForModulo,
  maquinasParaTiempoMuerto,
  type MaquinaOptTiempoMuerto,
} from '@/lib/maquina-sectores'
import {
  motivosForMaquina,
  resolveMotivoFamilia,
} from '@/lib/tiempos-muertos-motivos'
import { toast } from 'sonner'

export type MaquinaOpt = MaquinaOptTiempoMuerto

export type MaquinaConSectorOpt = MaquinaConSector

/** Datos para edición; en alta nueva se pasa `null`. */
export type TiempoMuertoEditRow = {
  id: string
  maquinaId: string | null
  fechaInicio: string
  fechaFin: string | null
  produccionM2PorHora: string
  m3Perdidos: string
  motivo: string | null
  observaciones: string | null
}

export function TiempoMuertoFormDialog({
  open,
  onOpenChange,
  maquinas,
  modulo,
  editing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Máquinas con sector (recomendado) para filtrar por módulo. */
  maquinas: MaquinaConSectorOpt[]
  /** Si se indica, solo se listan máquinas del sector operativo del módulo. */
  modulo?: ModuloMaquina
  editing: TiempoMuertoEditRow | null
}) {
  const router = useRouter()
  const [maquinaId, setMaquinaId] = useState('')
  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [produccionM2PorHora, setProduccionM2PorHora] = useState('0')
  const [m3Perdidos, setM3Perdidos] = useState('0')
  const [motivo, setMotivo] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [pending, setPending] = useState(false)

  const maquinasFiltradas = useMemo(
    () => maquinasParaTiempoMuerto(maquinas, modulo, editing?.maquinaId),
    [maquinas, modulo, editing?.maquinaId]
  )

  const maquinaNombre = useMemo(() => {
    if (!maquinaId) return null
    return maquinasFiltradas.find((m) => m.id === maquinaId)?.nombre
      ?? maquinas.find((m) => m.id === maquinaId)?.nombre
      ?? null
  }, [maquinaId, maquinasFiltradas, maquinas])

  const motivosCatalogo = useMemo(
    () => motivosForMaquina(maquinaNombre, modulo),
    [maquinaNombre, modulo]
  )

  const motivoCatalogoActivo = motivosCatalogo != null

  const motivoOptions = useMemo(() => {
    if (!motivosCatalogo) return []
    const base = motivosCatalogo.map((m) => ({ value: m, label: m }))
    const current = motivo.trim() || editing?.motivo?.trim() || ''
    if (current && !motivosCatalogo.includes(current)) {
      return [{ value: current, label: `${current} (histórico)` }, ...base]
    }
    return base
  }, [motivosCatalogo, motivo, editing?.motivo])

  const familiaLabel = resolveMotivoFamilia(maquinaNombre, modulo)

  const sectorLabel = modulo ? maquinaSectorForModulo(modulo) : null

  useEffect(() => {
    if (!open) return
    if (editing) {
      setMaquinaId(editing.maquinaId ?? '')
      setFechaInicio(toDateTimeLocalValue(editing.fechaInicio))
      setFechaFin(editing.fechaFin ? toDateTimeLocalValue(editing.fechaFin) : '')
      setProduccionM2PorHora(editing.produccionM2PorHora.replace('.', ','))
      setM3Perdidos(editing.m3Perdidos.replace('.', ','))
      setMotivo(editing.motivo ?? '')
      setObservaciones(editing.observaciones ?? '')
    } else {
      setMaquinaId('')
      setFechaInicio(nowDateTimeLocalValue())
      setFechaFin('')
      setProduccionM2PorHora('0')
      setM3Perdidos('0')
      setMotivo('')
      setObservaciones('')
    }
  }, [open, editing])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (motivoCatalogoActivo && !motivo.trim()) {
      toast.error('Seleccione un motivo de detención')
      return
    }
    setPending(true)
    try {
      await upsertTiempoMuerto({
        id: editing?.id,
        maquinaId: maquinaId || null,
        fechaInicio,
        fechaFin: fechaFin.trim() || null,
        produccionM2PorHora,
        m3Perdidos,
        motivo: motivo || null,
        observaciones: observaciones || null,
      })
      onOpenChange(false)
      router.refresh()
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
          <DialogTitle>{editing ? 'Editar' : 'Nuevo'} tiempo muerto</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <Label>
              Máquina
              {sectorLabel ? (
                <span className="ml-1 font-normal text-muted-foreground">(sector {sectorLabel})</span>
              ) : null}
            </Label>
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={maquinaId}
              onChange={(e) => {
                setMaquinaId(e.target.value)
                setMotivo('')
              }}
            >
              <option value="">
                {maquinasFiltradas.length === 0 && modulo
                  ? `— ${maquinaSectorEmptyHint(maquinaSectorForModulo(modulo))} —`
                  : '— Sin máquina —'}
              </option>
              {maquinasFiltradas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
            {modulo && maquinasFiltradas.length === 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {maquinaSectorEmptyHint(maquinaSectorForModulo(modulo))}
              </p>
            ) : null}
          </div>
          <div>
            <Label>Fecha y hora inicio</Label>
            <Input
              type="datetime-local"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              required
            />
          </div>
          <div>
            <Label>Fecha y hora fin (opcional)</Label>
            <Input type="datetime-local" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Producción m²/h (referencia)</Label>
              <Input
                value={produccionM2PorHora}
                onChange={(e) => setProduccionM2PorHora(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div>
              <Label>m³ perdidos</Label>
              <Input value={m3Perdidos} onChange={(e) => setM3Perdidos(e.target.value)} inputMode="decimal" />
            </div>
          </div>
          <div>
            <Label htmlFor="tm-motivo">
              Motivo
              {familiaLabel ? (
                <span className="ml-1 font-normal text-muted-foreground">({familiaLabel})</span>
              ) : maquinaNombre && /aserr/i.test(maquinaNombre) ? (
                <span className="ml-1 font-normal text-muted-foreground">(texto libre)</span>
              ) : null}
            </Label>
            {motivoCatalogoActivo ? (
              <SearchableCombobox
                id="tm-motivo"
                options={motivoOptions}
                value={motivo}
                onValueChange={setMotivo}
                placeholder="Seleccionar motivo…"
                emptyText="Sin motivos coincidentes"
                required
              />
            ) : (
              <Input
                id="tm-motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={
                  maquinaNombre && /aserr/i.test(maquinaNombre)
                    ? 'Detalle libre del operador…'
                    : 'Ej. mantenimiento'
                }
              />
            )}
            {!motivoCatalogoActivo && modulo === 'aserradero' ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Aserradero usa ingreso libre: el operador registra el detalle de cada detención.
              </p>
            ) : null}
          </div>
          <div>
            <Label>Observaciones</Label>
            <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={3} />
          </div>
          <Button type="submit" disabled={pending} className="bg-primary">
            Guardar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
