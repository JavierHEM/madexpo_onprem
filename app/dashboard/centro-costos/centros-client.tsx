'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteCentroCosto, upsertCentroCosto } from '@/lib/actions/maestros'
import { Edit, Plus, Search, Trash2, Wallet } from 'lucide-react'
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

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por código o nombre..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditing(null)
            setCodigo('')
            setNombre('')
            setCorr('1')
            setOpen(true)
          }}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nuevo centro
        </Button>
      </div>

      <MasterListCard title="Listado de centros de costo" icon={Wallet}>
        <div className="overflow-x-auto pb-4">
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
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                        onClick={() => {
                          setEditing(r)
                          setCodigo(r.codigo)
                          setNombre(r.nombre)
                          setCorr(String(r.correlativoInicio))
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
                        onClick={() =>
                          void deleteRecord({
                            title: 'Eliminar centro de costo',
                            description: `Se eliminará "${r.codigo} — ${r.nombre}". Si hay productos asociados, no podrá eliminarse.`,
                            action: () => deleteCentroCosto(r.id),
                          })
                        }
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
            <Button type="submit" disabled={pending} className="bg-primary">
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
