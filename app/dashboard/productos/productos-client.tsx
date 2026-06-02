'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteProducto, upsertProducto } from '@/lib/actions/maestros'
import { formatNumberChile } from '@/lib/format'
import { ChevronLeft, ChevronRight, Edit, Package, Plus, Search, Trash2 } from 'lucide-react'
import { ListPageTitle, MasterListCard, masterTableHeaderProps } from '@/components/dashboard/list-page'

type Opt = { id: string; nombre: string }
type Row = {
  id: string
  nombre: string
  medida: string
  mts3: string
  codSoftland: string | null
  categoriaId: string | null
  subcategoriaId: string | null
  centroCostoId: string | null
  piezasPorPaquete: number | null
}

function productosListUrl(page: number, q: string) {
  const p = new URLSearchParams()
  const qt = q.trim()
  if (qt) p.set('q', qt)
  if (page > 1) p.set('page', String(page))
  const s = p.toString()
  return s ? `/dashboard/productos?${s}` : '/dashboard/productos'
}

export function ProductosClient({
  rows,
  total,
  page,
  pageSize,
  q,
  categorias,
  subcategorias,
  centros,
}: {
  rows: Row[]
  total: number
  page: number
  pageSize: number
  q: string
  categorias: Opt[]
  subcategorias: (Opt & { categoriaId: string })[]
  centros: Opt[]
}) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [nombre, setNombre] = useState('')
  const [medida, setMedida] = useState('')
  const [mts3, setMts3] = useState('')
  const [codSoftland, setCodSoftland] = useState('')
  const [catId, setCatId] = useState('')
  const [subId, setSubId] = useState('')
  const [ccId, setCcId] = useState('')
  const [ppp, setPpp] = useState('')
  const [pending, setPending] = useState(false)
  const [searchInput, setSearchInput] = useState(q)

  useEffect(() => {
    setSearchInput(q)
  }, [q])

  const subsFiltered = subcategorias.filter((s) => !catId || s.categoriaId === catId)

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  function onSearch(e: React.FormEvent) {
    e.preventDefault()
    router.push(productosListUrl(1, searchInput))
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPending(true)
    try {
      await upsertProducto({
        id: editing?.id,
        nombre,
        medida,
        mts3,
        codSoftland: codSoftland || undefined,
        categoriaId: catId || undefined,
        subcategoriaId: subId || undefined,
        centroCostoId: ccId || undefined,
        piezasPorPaquete: ppp || undefined,
      })
      setOpen(false)
      router.refresh()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <ListPageTitle title="Productos" subtitle="Catálogo para aserradero y etiquetas" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={onSearch} className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Nombre, medida o código Softland..."
              className="pl-8"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              name="q"
              autoComplete="off"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="shrink-0">
              Buscar
            </Button>
            {q ? (
              <Button type="button" variant="ghost" className="shrink-0" asChild>
                <Link href="/dashboard/productos">Limpiar</Link>
              </Button>
            ) : null}
          </div>
        </form>
        <Button
          type="button"
          onClick={() => {
            setEditing(null)
            setNombre('')
            setMedida('')
            setMts3('')
            setCodSoftland('')
            setCatId('')
            setSubId('')
            setCcId('')
            setPpp('')
            setOpen(true)
          }}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nuevo producto
        </Button>
      </div>

      <MasterListCard title="Listado de productos" icon={Package}>
        <div className="overflow-x-auto pb-4">
          <div className="flex flex-col gap-3 border-b px-6 pb-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>
              {total === 0
                ? 'Sin resultados'
                : `Mostrando ${from}–${to} de ${total.toLocaleString('es-CL')}`}
              {q ? (
                <span className="ml-1">
                  · filtro «<span className="font-medium text-foreground">{q}</span>»
                </span>
              ) : null}
            </span>
            {total > pageSize ? (
              <div className="flex items-center gap-2">
                {page > 1 ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={productosListUrl(page - 1, q)} prefetch={false}>
                      <ChevronLeft className="mr-1 h-4 w-4" /> Anterior
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    <ChevronLeft className="mr-1 h-4 w-4" /> Anterior
                  </Button>
                )}
                <span className="tabular-nums">
                  Página {page} / {totalPages}
                </span>
                {page < totalPages ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={productosListUrl(page + 1, q)} prefetch={false}>
                      Siguiente <ChevronRight className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    Siguiente <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                )}
              </div>
            ) : null}
          </div>
          <Table>
            <TableHeader {...masterTableHeaderProps()}>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Medida</TableHead>
                <TableHead>m³</TableHead>
                <TableHead>Pzas/paq.</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} className="hover:bg-accent/50">
                  <TableCell className="font-medium">{r.nombre}</TableCell>
                  <TableCell>{r.medida}</TableCell>
                  <TableCell>{formatNumberChile(r.mts3)}</TableCell>
                  <TableCell>{r.piezasPorPaquete ?? '—'}</TableCell>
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
                          setMedida(r.medida)
                          setMts3(r.mts3.replace('.', ','))
                          setCodSoftland(r.codSoftland || '')
                          setCatId(r.categoriaId || '')
                          setSubId(r.subcategoriaId || '')
                          setCcId(r.centroCostoId || '')
                          setPpp(r.piezasPorPaquete != null ? String(r.piezasPorPaquete) : '')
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
                            title: 'Eliminar producto',
                            description: `Se eliminará "${r.nombre}". Si tiene movimientos de producción o inventario, no podrá eliminarse.`,
                            action: () => deleteProducto(r.id),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    {q ? 'No hay productos que coincidan con la búsqueda.' : 'No hay productos registrados.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </MasterListCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar' : 'Nuevo'} producto</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <Label>Nombre</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </div>
            <div>
              <Label>Medida</Label>
              <Input value={medida} onChange={(e) => setMedida(e.target.value)} required />
            </div>
            <div>
              <Label>m³ unitario</Label>
              <Input value={mts3} onChange={(e) => setMts3(e.target.value)} required />
            </div>
            <div>
              <Label>Código Softland</Label>
              <Input value={codSoftland} onChange={(e) => setCodSoftland(e.target.value)} />
            </div>
            <div>
              <Label>Categoría</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={catId}
                onChange={(e) => {
                  setCatId(e.target.value)
                  setSubId('')
                }}
              >
                <option value="">—</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Subcategoría</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={subId}
                onChange={(e) => setSubId(e.target.value)}
              >
                <option value="">—</option>
                {subsFiltered.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Centro de costo</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={ccId}
                onChange={(e) => setCcId(e.target.value)}
              >
                <option value="">—</option>
                {centros.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Piezas por paquete</Label>
              <Input value={ppp} onChange={(e) => setPpp(e.target.value)} type="number" min={0} placeholder="Opcional" />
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
