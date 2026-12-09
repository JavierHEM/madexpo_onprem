'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FilterField, RowActions, TableEmptyRow } from '@/components/app'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteTrozo, upsertTrozo } from '@/lib/actions/maestros'
import { getActionErrorMessage } from '@/lib/action-errors'
import { fmtNumero } from '@/lib/formato'
import { Box, Plus, Search } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'
import { toast } from 'sonner'

type Row = { id: string; nombre: string; medida: string; mts3: string; codSoftland: string | null }

export function TrozosClient({ initial }: { initial: Row[] }) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [nombre, setNombre] = useState('')
  const [medida, setMedida] = useState('')
  const [mts3, setMts3] = useState('')
  const [cod, setCod] = useState('')
  const [pending, setPending] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = useMemo(
    () =>
      initial.filter(
        (r) =>
          r.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.medida.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (r.codSoftland ?? '').toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [initial, searchTerm]
  )

  function openNew() {
    setEditing(null)
    setNombre('')
    setMedida('')
    setMts3('')
    setCod('')
    setOpen(true)
  }

  function openEdit(r: Row) {
    setEditing(r)
    setNombre(r.nombre)
    setMedida(r.medida)
    setMts3(r.mts3.replace('.', ','))
    setCod(r.codSoftland || '')
    setOpen(true)
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    try {
      await upsertTrozo({
        id: editing?.id,
        nombre,
        medida,
        mts3,
        codSoftland: cod || undefined,
      })
      setOpen(false)
      router.refresh()
    } catch (err) {
      toast.error(getActionErrorMessage(err, { context: 'save' }))
    } finally {
      setPending(false)
    }
  }

  function confirmDelete(r: Row) {
    void deleteRecord({
      title: 'Eliminar trozo',
      description: `Se eliminará el trozo "${r.medida}". Si está en recepciones o consumos, no podrá eliminarse.`,
      action: () => deleteTrozo(r.id),
    })
  }

  return (
    <div className="space-y-6">
      <ListPageTitle
        title="Trozos"
        subtitle="Medidas y factor m³ JAS por pieza (recepción, descortezado y consumo aserradero)"
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <FilterField label="Buscar" htmlFor="tro-buscar">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input
              id="tro-buscar"
              placeholder="Buscar trozo, medida o Softland..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </FilterField>
        <Button type="button" onClick={openNew} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" /> Nuevo trozo
        </Button>
      </div>

      <MasterListCard title="Listado de trozos" icon={Box}>
        <Table>
          <TableHeader {...masterTableHeaderProps()}>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Medida</TableHead>
              <TableHead>m³ JAS</TableHead>
              <TableHead>Softland</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((r) => (
              <TableRow key={r.id} className="hover:bg-accent/50">
                <TableCell className="font-medium">{r.nombre}</TableCell>
                <TableCell>{r.medida}</TableCell>
                <TableCell>{fmtNumero(r.mts3, 5)}</TableCell>
                <TableCell className="text-muted-foreground">{r.codSoftland || '—'}</TableCell>
                <TableCell className="text-right">
                  <RowActions onEdit={() => openEdit(r)} onDelete={() => confirmDelete(r)} />
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableEmptyRow colSpan={5}>
                {searchTerm ? 'Sin resultados para la búsqueda.' : 'Sin registros.'}
              </TableEmptyRow>
            )}
          </TableBody>
        </Table>
      </MasterListCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar trozo' : 'Nuevo trozo'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Nombre</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </div>
            <div>
              <Label>Medida (pulg.)</Label>
              <Input value={medida} onChange={(e) => setMedida(e.target.value)} required />
            </div>
            <div>
              <Label>m³ JAS por pieza</Label>
              <Input value={mts3} onChange={(e) => setMts3(e.target.value)} required />
            </div>
            <div>
              <Label>Código Softland</Label>
              <Input value={cod} onChange={(e) => setCod(e.target.value)} />
            </div>
            <Button type="submit" disabled={pending}>
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
