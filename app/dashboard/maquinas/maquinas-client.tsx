'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteMaquina, upsertMaquina } from '@/lib/actions/maestros'
import { getActionErrorMessage } from '@/lib/action-errors'
import { MAQUINA_SECTORES, normalizeMaquinaSector } from '@/lib/maquina-sectores'
import { Edit, Plus, Search, Settings, Trash2 } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'
import { toast } from 'sonner'

type Row = { id: string; nombre: string; sector: string | null; codigo: string | null }

export function MaquinasClient({ initial }: { initial: Row[] }) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [nombre, setNombre] = useState('')
  const [sector, setSector] = useState('')
  const [codigo, setCodigo] = useState('')
  const [pending, setPending] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = useMemo(
    () =>
      initial.filter(
        (r) =>
          r.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (r.sector ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (r.codigo ?? '').toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [initial, searchTerm]
  )

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!sector) {
      toast.error('Seleccione un sector')
      return
    }
    setPending(true)
    try {
      await upsertMaquina({ id: editing?.id, nombre, sector, codigo: codigo || undefined })
      setOpen(false)
      toast.success(editing ? 'Máquina actualizada' : 'Máquina creada')
      router.refresh()
    } catch (e) {
      toast.error(getActionErrorMessage(e, { context: 'save' }))
    } finally {
      setPending(false)
    }
  }

  function onDel(r: Row) {
    void deleteRecord({
      title: 'Eliminar máquina',
      description: `Se eliminará la máquina "${r.nombre}". Si tiene producción o consumos asociados, no podrá eliminarse.`,
      action: () => deleteMaquina(r.id),
    })
  }

  return (
    <div className="space-y-6">
      <ListPageTitle title="Máquinas" subtitle="Equipos por sector y código" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar nombre, sector o código..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditing(null)
            setNombre('')
            setSector('')
            setCodigo('')
            setOpen(true)
          }}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nueva máquina
        </Button>
      </div>

      <MasterListCard title="Listado de máquinas" icon={Settings}>
        <div className="overflow-x-auto pb-4">
          <Table>
            <TableHeader {...masterTableHeaderProps()}>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Sector</TableHead>
                <TableHead>Código</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-accent/50">
                  <TableCell className="font-medium">{r.nombre}</TableCell>
                  <TableCell>{r.sector || '—'}</TableCell>
                  <TableCell className="font-mono">{r.codigo || '—'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                        onClick={() => {
                          setEditing(r)
                          setNombre(r.nombre)
                          setSector(normalizeMaquinaSector(r.sector) ?? '')
                          setCodigo(r.codigo || '')
                          setOpen(true)
                        }}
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
                  <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                    No hay resultados
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </MasterListCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar' : 'Nueva'} máquina</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Nombre</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </div>
            <div>
              <Label>Sector</Label>
              <Select value={sector || undefined} onValueChange={setSector} required>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione sector" />
                </SelectTrigger>
                <SelectContent>
                  {MAQUINA_SECTORES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Código</Label>
              <Input value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            </div>
            <Button type="submit" disabled={pending} className="bg-primary">
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
