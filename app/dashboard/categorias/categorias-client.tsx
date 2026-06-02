'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteCategoria, deleteSubcategoria, upsertCategoria, upsertSubcategoria } from '@/lib/actions/maestros'
import { ChevronDown, ChevronRight, Edit, Plus, Search, Tag, Trash2 } from 'lucide-react'
import { ListPageTitle, MasterListCard } from '@/components/dashboard/list-page'
import { cn } from '@/lib/utils'

type SubRow = { id: string; nombre: string }
type CategoriaConSubs = { id: string; nombre: string; subcategorias: SubRow[] }

function subsForSearch(cat: CategoriaConSubs, q: string): SubRow[] {
  if (!q) return cat.subcategorias
  const ql = q.toLowerCase()
  if (cat.nombre.toLowerCase().includes(ql)) return cat.subcategorias
  return cat.subcategorias.filter((s) => s.nombre.toLowerCase().includes(ql))
}

export function CategoriasClient({ initial }: { initial: CategoriaConSubs[] }) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [searchTerm, setSearchTerm] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const [catOpen, setCatOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<CategoriaConSubs | null>(null)
  const [catNombre, setCatNombre] = useState('')
  const [catPending, setCatPending] = useState(false)

  const [subOpen, setSubOpen] = useState(false)
  const [editingSub, setEditingSub] = useState<SubRow | null>(null)
  const [subCategoriaId, setSubCategoriaId] = useState('')
  const [subNombre, setSubNombre] = useState('')
  const [subPending, setSubPending] = useState(false)

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return initial
    return initial.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) || c.subcategorias.some((s) => s.nombre.toLowerCase().includes(q))
    )
  }, [initial, searchTerm])

  const isSearching = searchTerm.trim().length > 0

  function isOpenWhileSearching(cat: CategoriaConSubs, q: string) {
    const ql = q.toLowerCase()
    const subs = subsForSearch(cat, ql)
    return subs.length > 0 || cat.nombre.toLowerCase().includes(ql)
  }

  const toggle = (id: string) => {
    if (isSearching) return
    setExpanded((e) => ({ ...e, [id]: !(e[id] ?? false) }))
  }

  async function onSubmitCat(e: React.FormEvent) {
    e.preventDefault()
    setCatPending(true)
    try {
      await upsertCategoria({ id: editingCat?.id, nombre: catNombre })
      setCatOpen(false)
      router.refresh()
    } finally {
      setCatPending(false)
    }
  }

  async function onSubmitSub(e: React.FormEvent) {
    e.preventDefault()
    setSubPending(true)
    try {
      await upsertSubcategoria({ id: editingSub?.id, categoriaId: subCategoriaId, nombre: subNombre })
      setSubOpen(false)
      router.refresh()
    } finally {
      setSubPending(false)
    }
  }

  return (
    <div className="space-y-6">
      <ListPageTitle title="Categorías y subcategorías" subtitle="Clasificación jerárquica de productos" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar categoría o subcategoría..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingCat(null)
            setCatNombre('')
            setCatOpen(true)
          }}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nueva categoría
        </Button>
      </div>

      <MasterListCard title="Listado de Categorías y Subcategorías" icon={Tag}>
        <div className="divide-y divide-border px-0 pb-4 sm:px-0">
          {filtered.map((cat) => {
            const q = searchTerm.trim().toLowerCase()
            const open = isSearching ? isOpenWhileSearching(cat, q) : expanded[cat.id] ?? false
            const subs = subsForSearch(cat, q)
            const count = cat.subcategorias.length

            return (
              <div key={cat.id} className="bg-card">
                <div
                  className={cn(
                    'flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6',
                    'hover:bg-accent/40'
                  )}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      'h-8 w-8 shrink-0 rounded-full',
                      open ? 'text-primary' : 'text-muted-foreground'
                    )}
                    aria-expanded={open}
                    onClick={() => toggle(cat.id)}
                  >
                    {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </Button>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-foreground">{cat.nombre}</div>
                    <div className="text-xs text-muted-foreground">ID: {cat.id}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <span className="hidden text-sm text-muted-foreground sm:inline">
                      {count === 1 ? '1 subcategoría' : `${count} subcategorías`}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                      onClick={() => {
                        setEditingCat(cat)
                        setCatNombre(cat.nombre)
                        setCatOpen(true)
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
                          title: 'Eliminar categoría',
                          description: `Se eliminará "${cat.nombre}" y solo es posible si no tiene subcategorías ni productos asociados.`,
                          action: () => deleteCategoria(cat.id),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {open && (
                  <div className="border-t border-border/80 bg-muted/20 px-4 py-3 pl-10 sm:px-6 sm:pl-14">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <Tag className="h-4 w-4 text-muted-foreground" />
                        Subcategorías
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => {
                          setEditingSub(null)
                          setSubNombre('')
                          setSubCategoriaId(cat.id)
                          setSubOpen(true)
                        }}
                      >
                        <Plus className="mr-1.5 h-4 w-4" /> Nueva subcategoría
                      </Button>
                    </div>
                    <ul className="space-y-2">
                      {subs.map((s) => (
                        <li
                          key={s.id}
                          className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-foreground">{s.nombre}</div>
                            <div className="text-xs text-muted-foreground">ID: {s.id}</div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                              onClick={() => {
                                setEditingSub(s)
                                setSubNombre(s.nombre)
                                setSubCategoriaId(cat.id)
                                setSubOpen(true)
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
                                  title: 'Eliminar subcategoría',
                                  description: `Se eliminará "${s.nombre}". Si hay productos asociados, no podrá eliminarse.`,
                                  action: () => deleteSubcategoria(s.id),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      ))}
                      {subs.length === 0 && (
                        <li className="py-4 text-center text-sm text-muted-foreground">
                          {isSearching ? 'Ninguna subcategoría coincide con la búsqueda.' : 'Sin subcategorías.'}
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}

          {filtered.length === 0 && (
            <div className="px-6 py-12 text-center text-muted-foreground">No hay resultados</div>
          )}
        </div>
      </MasterListCard>

      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCat ? 'Editar' : 'Nueva'} categoría</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmitCat} className="space-y-3">
            <div>
              <Label>Nombre</Label>
              <Input value={catNombre} onChange={(e) => setCatNombre(e.target.value)} required />
            </div>
            <Button type="submit" disabled={catPending} className="bg-primary">
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={subOpen} onOpenChange={setSubOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSub ? 'Editar' : 'Nueva'} subcategoría</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmitSub} className="space-y-3">
            <div>
              <Label>Categoría</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={subCategoriaId}
                onChange={(e) => setSubCategoriaId(e.target.value)}
                required
              >
                {initial.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Nombre</Label>
              <Input value={subNombre} onChange={(e) => setSubNombre(e.target.value)} required />
            </div>
            <Button type="submit" disabled={subPending} className="bg-primary">
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
