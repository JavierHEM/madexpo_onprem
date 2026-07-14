'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteMerma } from '@/lib/actions/mermas'
import { formatDateCL } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Edit, PackageX, Plus, Search, Trash2 } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'
import { MermaFormDialog, type MermaEditRow } from '@/components/mermas/merma-form-dialog'
import type { MaquinaConSector } from '@/lib/maquina-sectores'

type Row = {
  id: string
  centroCostoId: string | null
  maquinaId: string | null
  fecha: string
  totalM3: string
  maquinaNombre: string | null
  centroCostoLabel: string | null
}

type CentroOpt = { id: string; label: string }

function rowToEdit(r: Row): MermaEditRow {
  return {
    id: r.id,
    centroCostoId: r.centroCostoId,
    maquinaId: r.maquinaId,
    fecha: r.fecha,
    totalM3: r.totalM3,
  }
}

export function MermasClient({
  initial,
  maquinas,
  centros,
}: {
  initial: Row[]
  maquinas: MaquinaConSector[]
  centros: CentroOpt[]
}) {
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<MermaEditRow | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    if (!q) return initial
    return initial.filter((r) => {
      const hay = [r.maquinaNombre, r.centroCostoLabel, formatDateCL(r.fecha), r.totalM3]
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
      title: 'Eliminar merma',
      description: 'Se eliminará este registro de merma. Esta acción no se puede deshacer.',
      action: () => deleteMerma(r.id),
    })
  }

  return (
    <div className="space-y-6">
      <ListPageTitle
        title="Mermas por máquina"
        subtitle="Registro de m³ de merma por centro de costo y máquina"
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar máquina, centro, fecha..."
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

      <MasterListCard title="Listado de mermas" icon={PackageX}>
        <div className="overflow-x-auto pb-4">
          <Table>
            <TableHeader {...masterTableHeaderProps()}>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Centro de costo</TableHead>
                <TableHead>Máquina</TableHead>
                <TableHead className="text-right">m³ merma</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-accent/50">
                  <TableCell className="whitespace-nowrap">{formatDateCL(r.fecha)}</TableCell>
                  <TableCell>{r.centroCostoLabel || '—'}</TableCell>
                  <TableCell>{r.maquinaNombre || '—'}</TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatNumberChile(r.totalM3, 3)}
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
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    No hay resultados
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </MasterListCard>

      <MermaFormDialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v)
          if (!v) setEditing(null)
        }}
        maquinas={maquinas}
        centros={centros}
        editing={editing}
      />
    </div>
  )
}
