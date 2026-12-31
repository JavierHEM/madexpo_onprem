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

/** Suma `dias` a una fecha `YYYY-MM-DD` por calendario (sin zona horaria). */
function addDiasFecha(fecha: string, dias: number): string {
  const [y, m, d] = fecha.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + dias))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

/** Separa un valor `YYYY-MM-DDTHH:mm` (hora local) en fecha y hora. */
function splitLocal(v: string): { fecha: string; hora: string } {
  const [fecha = '', hora = ''] = v.split('T')
  return { fecha, hora }
}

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
  const [fecha, setFecha] = useState('')
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')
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
      const ini = splitLocal(toDateTimeLocalValue(editing.fechaInicio))
      setFecha(ini.fecha)
      setHoraInicio(ini.hora)
      setHoraFin(editing.fechaFin ? splitLocal(toDateTimeLocalValue(editing.fechaFin)).hora : '')
      setProduccionM2PorHora(editing.produccionM2PorHora.replace('.', ','))
      setM3Perdidos(editing.m3Perdidos.replace('.', ','))
      setMotivo(editing.motivo ?? '')
      setObservaciones(editing.observaciones ?? '')
    } else {
      setMaquinaId('')
      const ahora = splitLocal(nowDateTimeLocalValue())
      setFecha(ahora.fecha)
      setHoraInicio(ahora.hora)
      setHoraFin('')
      setProduccionM2PorHora('0')
      setM3Perdidos('0')
      setMotivo('')
      setObservaciones('')
    }
  }, [open, editing])

  // Fin anterior al inicio: la parada cruza la medianoche (turno de noche), el fin es del día siguiente.
  const cruzaMedianoche = Boolean(horaFin && horaInicio && horaFin < horaInicio)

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
        fechaInicio: `${fecha}T${horaInicio}`,
        fechaFin: horaFin ? `${cruzaMedianoche ? addDiasFecha(fecha, 1) : fecha}T${horaFin}` : null,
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
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Fecha</Label>
              <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            </div>
            <div>
              <Label>Hora inicio</Label>
              <Input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} required />
            </div>
            <div>
              <Label>Hora fin (opcional)</Label>
              <Input type="time" value={horaFin} onChange={(e) => setHoraFin(e.target.value)} />
            </div>
          </div>
          {cruzaMedianoche ? (
            <p className="-mt-1 text-xs text-muted-foreground">
              La hora de fin es menor que la de inicio: se registrará como del día siguiente.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Producción m³/h (referencia)</Label>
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
