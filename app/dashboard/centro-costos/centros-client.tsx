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
import { deleteCentroCosto, upsertCentroCosto } from '@/lib/actions/maestros'
import { Plus, Search, Wallet } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'

type Row = { id: string; codigo: string; nombre: string; correlativoInicio: number }

export function CentrosClient({ initial }: { initial: Row[] }) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [corr, setCorr] = useState('1')
  const [pending, setPending] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = useMemo(
    () =>
      initial.filter(
        (r) =>
          r.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.codigo.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [initial, searchTerm]
  )

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    try {
      await upsertCentroCosto({ id: editing?.id, codigo, nombre, correlativoInicio: corr })
      setOpen(false)
      router.refresh()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <ListPageTitle title="Centros de costo" subtitle="Códigos y correlativos para etiquetas" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <FilterField label="Buscar" htmlFor="cc-buscar">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
            <Input
              id="cc-buscar"
              placeholder="Buscar por código o nombre..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </FilterField>
        <Button
          type="button"
          onClick={() => {
            setEditing(null)
            setCodigo('')
            setNombre('')
            setCorr('1')
            setOpen(true)
          }}
          className="w-full sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nuevo centro
        </Button>
      </div>

      <MasterListCard title="Listado de centros de costo" icon={Wallet}>
        <Table>
          <TableHeader {...masterTableHeaderProps()}>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Correlativo inicio</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((r) => (
              <TableRow key={r.id} className="hover:bg-accent/50">
                <TableCell className="font-mono">{r.codigo}</TableCell>
                <TableCell className="font-medium">{r.nombre}</TableCell>
                <TableCell>{r.correlativoInicio}</TableCell>
                <TableCell className="text-right">
                  <RowActions
                    onEdit={() => {
                      setEditing(r)
                      setCodigo(r.codigo)
                      setNombre(r.nombre)
                      setCorr(String(r.correlativoInicio))
                      setOpen(true)
                    }}
                    onDelete={() =>
                      void deleteRecord({
                        title: 'Eliminar centro de costo',
                        description: `Se eliminará "${r.codigo} — ${r.nombre}". Si hay productos asociados, no podrá eliminarse.`,
                        action: () => deleteCentroCosto(r.id),
                      })
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableEmptyRow colSpan={4}>
                {searchTerm ? 'Sin resultados para la búsqueda.' : 'Sin registros.'}
              </TableEmptyRow>
            )}
          </TableBody>
        </Table>
      </MasterListCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar' : 'Nuevo'} centro de costo</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Código</Label>
              <Input value={codigo} onChange={(e) => setCodigo(e.target.value)} required />
            </div>
            <div>
              <Label>Nombre</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </div>
            <div>
              <Label>Correlativo inicio</Label>
              <Input value={corr} onChange={(e) => setCorr(e.target.value)} required />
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
