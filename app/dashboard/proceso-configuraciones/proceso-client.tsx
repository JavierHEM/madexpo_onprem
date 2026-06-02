'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteProcesoConfiguracion, upsertProcesoConfiguracion } from '@/lib/actions/maestros'
import { Edit, Plus, Search, Sliders, Trash2 } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'

type Row = {
  id: string
  proceso: string
  nombre: string
  factorActivo: boolean
  factorValor: string
  activo: boolean
}

export function ProcesoClient({ initial }: { initial: Row[] }) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [proceso, setProceso] = useState('')
  const [nombre, setNombre] = useState('')
  const [factorActivo, setFactorActivo] = useState(false)
  const [factorValor, setFactorValor] = useState('0.128')
  const [activo, setActivo] = useState(true)
  const [pending, setPending] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  const filtered = useMemo(
    () =>
      initial.filter(
        (r) =>
          r.proceso.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.nombre.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [initial, searchTerm]
  )

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    try {
      await upsertProcesoConfiguracion({
        id: editing?.id,
        proceso,
        nombre,
        factorActivo,
        factorValor,
        activo,
      })
      setOpen(false)
      router.refresh()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <ListPageTitle title="Configuración de procesos" subtitle="Factores y parámetros por proceso" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por clave o nombre..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditing(null)
            setProceso('')
            setNombre('')
            setFactorActivo(false)
            setFactorValor('0.128')
            setActivo(true)
            setOpen(true)
          }}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nuevo proceso
        </Button>
      </div>

      <MasterListCard title="Listado de configuraciones" icon={Sliders}>
        <div className="overflow-x-auto pb-4">
          <Table>
            <TableHeader {...masterTableHeaderProps()}>
              <TableRow>
                <TableHead>Proceso</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Factor</TableHead>
                <TableHead>Activo</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id} className="hover:bg-accent/50">
                  <TableCell className="font-mono">{r.proceso}</TableCell>
                  <TableCell className="font-medium">{r.nombre}</TableCell>
                  <TableCell>{r.factorActivo ? r.factorValor : '—'}</TableCell>
                  <TableCell>{r.activo ? 'Sí' : 'No'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                        onClick={() => {
                          setEditing(r)
                          setProceso(r.proceso)
                          setNombre(r.nombre)
                          setFactorActivo(r.factorActivo)
                          setFactorValor(r.factorValor)
                          setActivo(r.activo)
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
                            title: 'Eliminar configuración',
                            description: `Se eliminará la configuración "${r.nombre}" del proceso ${r.proceso}.`,
                            action: () => deleteProcesoConfiguracion(r.id),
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
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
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
            <DialogTitle>{editing ? 'Editar' : 'Nuevo'} proceso</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Clave proceso (única)</Label>
              <Input value={proceso} onChange={(e) => setProceso(e.target.value)} required disabled={!!editing} />
            </div>
            <div>
              <Label>Nombre visible</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="fa" checked={factorActivo} onChange={(e) => setFactorActivo(e.target.checked)} />
              <Label htmlFor="fa">Factor activo</Label>
            </div>
            <div>
              <Label>Valor factor</Label>
              <Input value={factorValor} onChange={(e) => setFactorValor(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="ac" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
              <Label htmlFor="ac">Activo</Label>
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
