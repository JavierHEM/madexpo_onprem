'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteTiempoMuerto } from '@/lib/actions/tiempos-muertos'
import { formatDateTimeCL } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Edit, Plus, Search, Timer, Trash2 } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'
import {
  TiempoMuertoFormDialog,
  type MaquinaOpt,
  type TiempoMuertoEditRow,
} from '@/components/tiempos-muertos/tiempo-muerto-form-dialog'

type Row = {
  id: string
  maquinaId: string | null
  maquinaNombre: string | null
  fechaInicio: string
  fechaFin: string | null
  produccionM2PorHora: string
  m3Perdidos: string
  motivo: string | null
  observaciones: string | null
}

function rowToEdit(r: Row): TiempoMuertoEditRow {
  return {
    id: r.id,
    maquinaId: r.maquinaId,
    fechaInicio: r.fechaInicio,
    fechaFin: r.fechaFin,
    produccionM2PorHora: r.produccionM2PorHora,
    m3Perdidos: r.m3Perdidos,
    motivo: r.motivo,
    observaciones: r.observaciones,
  }
}

export function TiemposMuertosClient({
  initial,
  maquinas,
}: {
  initial: Row[]
  maquinas: MaquinaOpt[]
}) {
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<TiempoMuertoEditRow | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    if (!q) return initial
    return initial.filter((r) => {
      const hay = [
        r.maquinaNombre,
        r.motivo,
        r.observaciones,
        formatDateTimeCL(r.fechaInicio),
        r.fechaFin ? formatDateTimeCL(r.fechaFin) : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [initial, searchTerm])

  function openNew() {
    setEditing(null)
    setOpen(true)
  }

  function openEdit(r: Row) {
    setEditing(rowToEdit(r))
    setOpen(true)
  }

  function onDel(r: Row) {
    void deleteRecord({
      title: 'Eliminar tiempo muerto',
      description: 'Se eliminará este registro de parada o tiempo muerto. Esta acción no se puede deshacer.',
      action: () => deleteTiempoMuerto(r.id),
    })
  }

  return (
    <div className="space-y-6">
      <ListPageTitle
        title="Tiempos muertos"
        subtitle="Paradas de máquina, m²/h de referencia y m³ perdidos"
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar motivo, máquina, fechas..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={openNew}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nuevo registro
        </Button>
      </div>

      <MasterListCard title="Listado de tiempos muertos" icon={Timer}>
        <div className="overflow-x-auto pb-4">
          <Table>
            <TableHeader {...masterTableHeaderProps()}>
              <TableRow>
                <TableHead>Inicio</TableHead>
                <TableHead>Fin</TableHead>
                <TableHead>Máquina</TableHead>
                <TableHead className="text-right">m²/h</TableHead>
                <TableHead className="text-right">m³ perdidos</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-accent/50">
                  <TableCell className="whitespace-nowrap">{formatDateTimeCL(r.fechaInicio)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateTimeCL(r.fechaFin)}</TableCell>
                  <TableCell>{r.maquinaNombre || '—'}</TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatNumberChile(r.produccionM2PorHora, 2)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatNumberChile(r.m3Perdidos, 3)}
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate" title={r.motivo ?? undefined}>
                    {r.motivo || '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                        onClick={() => openEdit(r)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-red-600 hover:text-red-800"
                        onClick={() => onDel(r)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No hay resultados
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </MasterListCard>

      <TiempoMuertoFormDialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v)
          if (!v) setEditing(null)
        }}
        maquinas={maquinas}
        editing={editing}
      />
    </div>
  )
}
