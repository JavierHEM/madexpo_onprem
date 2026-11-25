'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deletePredio, deleteProveedor, upsertPredio, upsertProveedor } from '@/lib/actions/maestros'
import { formatDateCL } from '@/lib/date'
import { formatPesosCL } from '@/lib/recepcion-valorizado-report'
import { ChevronDown, ChevronRight, Edit, MapPin, Plus, Search, Trash2, Truck } from 'lucide-react'
import { ListPageTitle, MasterListCard } from '@/components/dashboard/list-page'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type PredioRow = {
  id: string
  nombre: string
  certificacion: string | null
  rol: string
  regionId: string | null
  ciudadId: string | null
  comunaId: string | null
  ciudadNombre: string
  comunaNombre: string
}

type PrecioHistorial = { id: string; precioM3Jas: number; createdAt: string }

type ProveedorConPredios = {
  id: string
  rut: string
  nombre: string
  precioM3Jas: number
  historial: PrecioHistorial[]
  predios: PredioRow[]
}

type Opt = { id: string; nombre: string; idRegion?: string; idCiudad?: string }

function prediosForSearch(p: ProveedorConPredios, q: string): PredioRow[] {
  if (!q) return p.predios
  const ql = q.toLowerCase()
  if (p.nombre.toLowerCase().includes(ql) || p.rut.toLowerCase().includes(ql)) return p.predios
  return p.predios.filter(
    (pr) =>
      pr.nombre.toLowerCase().includes(ql) ||
      (pr.certificacion || '').toLowerCase().includes(ql) ||
      pr.rol.toLowerCase().includes(ql) ||
      pr.ciudadNombre.toLowerCase().includes(ql) ||
      pr.comunaNombre.toLowerCase().includes(ql)
  )
}

function isOpenWhileSearching(p: ProveedorConPredios, q: string) {
  const ql = q.toLowerCase()
  const list = prediosForSearch(p, ql)
  return list.length > 0 || p.nombre.toLowerCase().includes(ql) || p.rut.toLowerCase().includes(ql)
}

export function ProveedoresClient({
  initial,
  regiones,
  ciudades,
  comunas,
}: {
  initial: ProveedorConPredios[]
  regiones: Opt[]
  ciudades: Opt[]
  comunas: Opt[]
}) {
  const router = useRouter()
  const deleteRecord = useDeleteRecord()
  const [searchTerm, setSearchTerm] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const [provOpen, setProvOpen] = useState(false)
  const [editingProv, setEditingProv] = useState<ProveedorConPredios | null>(null)
  const [provRut, setProvRut] = useState('')
  const [provNombre, setProvNombre] = useState('')
  const [provPrecio, setProvPrecio] = useState('0')
  const [provPending, setProvPending] = useState(false)

  const [predOpen, setPredOpen] = useState(false)
  const [editingPred, setEditingPred] = useState<PredioRow | null>(null)
  const [predProvId, setPredProvId] = useState('')
  const [nombre, setNombre] = useState('')
  const [cert, setCert] = useState('')
  const [rol, setRol] = useState('')
  const [regId, setRegId] = useState('')
  const [ciuId, setCiuId] = useState('')
  const [comId, setComId] = useState('')
  const [predPending, setPredPending] = useState(false)

  const ciudadesFiltradas = useMemo(
    () => ciudades.filter((c) => !regId || c.idRegion === regId),
    [ciudades, regId]
  )
  const comunasFiltradas = useMemo(
    () => comunas.filter((c) => !ciuId || c.idCiudad === ciuId),
    [comunas, ciuId]
  )

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return initial
    return initial.filter((p) => {
      if (p.nombre.toLowerCase().includes(q) || p.rut.toLowerCase().includes(q)) return true
      return p.predios.some(
        (pr) =>
          pr.nombre.toLowerCase().includes(q) ||
          (pr.certificacion || '').toLowerCase().includes(q) ||
          pr.rol.toLowerCase().includes(q) ||
          pr.ciudadNombre.toLowerCase().includes(q) ||
          pr.comunaNombre.toLowerCase().includes(q)
      )
    })
  }, [initial, searchTerm])

  const isSearching = searchTerm.trim().length > 0

  const toggle = (id: string) => {
    if (isSearching) return
    setExpanded((e) => ({ ...e, [id]: !(e[id] ?? false) }))
  }

  async function onSubmitProv(e: React.FormEvent) {
    e.preventDefault()
    setProvPending(true)
    try {
      const precioM3Jas = Number(provPrecio)
      if (!Number.isFinite(precioM3Jas) || precioM3Jas < 0) {
        toast.error('El precio pactado no puede ser negativo')
        return
      }
      await upsertProveedor({
        id: editingProv?.id,
        rut: provRut,
        nombre: provNombre,
        precioM3Jas,
      })
      setProvOpen(false)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error')
    } finally {
      setProvPending(false)
    }
  }

  async function onSubmitPred(e: React.FormEvent) {
    e.preventDefault()
    if (!regId || !ciuId || !comId) {
      toast.error('Seleccione región, ciudad y comuna')
      return
    }
    setPredPending(true)
    try {
      await upsertPredio({
        id: editingPred?.id,
        proveedorId: predProvId,
        regionId: regId,
        ciudadId: ciuId,
        comunaId: comId,
        nombre,
        certificacion: cert,
        rol,
      })
      setPredOpen(false)
      router.refresh()
    } finally {
      setPredPending(false)
    }
  }

  function openNewPredio(proveedorId: string) {
    setEditingPred(null)
    setNombre('')
    setCert('')
    setRol('')
    setPredProvId(proveedorId)
    setRegId('')
    setCiuId('')
    setComId('')
    setPredOpen(true)
  }

  function openEditPredio(pr: PredioRow, proveedorId: string) {
    setEditingPred(pr)
    setNombre(pr.nombre)
    setCert(pr.certificacion ?? '')
    setRol(pr.rol)
    setPredProvId(proveedorId)
    setRegId(pr.regionId || '')
    setCiuId(pr.ciudadId || '')
    setComId(pr.comunaId || '')
    setPredOpen(true)
  }

  return (
    <div className="space-y-6">
      <ListPageTitle
        title="Proveedores y Predios"
        subtitle="Gestiona proveedores y sus predios desde una sola interfaz."
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar proveedor..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingProv(null)
            setProvRut('')
            setProvNombre('')
            setProvPrecio('0')
            setProvOpen(true)
          }}
          className="w-full bg-primary text-primary-foreground sm:w-auto"
        >
          <Plus className="mr-2 h-4 w-4" /> Nuevo Proveedor
        </Button>
      </div>

      <MasterListCard title="Proveedores y Predios" icon={Truck}>
        <div className="divide-y divide-border px-0 pb-4 sm:px-0">
          {filtered.map((prov) => {
            const q = searchTerm.trim().toLowerCase()
            const open = isSearching ? isOpenWhileSearching(prov, q) : expanded[prov.id] ?? false
            const predios = prediosForSearch(prov, q)
            const n = prov.predios.length
            const countLabel = n === 1 ? '1 predio' : `${n} predios`

            return (
              <div key={prov.id} className="bg-card">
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
                    onClick={() => toggle(prov.id)}
                  >
                    {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </Button>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-foreground">{prov.nombre}</div>
                    <div className="text-xs text-muted-foreground">
                      {prov.rut}
                      {' · '}
                      {formatPesosCL(prov.precioM3Jas)} / m³ JAS
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <span className="hidden text-sm text-muted-foreground sm:inline">{countLabel}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800"
                      onClick={() => {
                        setEditingProv(prov)
                        setProvRut(prov.rut)
                        setProvNombre(prov.nombre)
                        setProvPrecio(String(prov.precioM3Jas ?? 0))
                        setProvOpen(true)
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
                          title: 'Eliminar proveedor',
                          description: `Se eliminará "${prov.nombre}". Si tiene predios o recepciones asociadas, no podrá eliminarse.`,
                          action: () => deleteProveedor(prov.id),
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
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        Predios
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => openNewPredio(prov.id)}
                      >
                        <Plus className="mr-1.5 h-4 w-4" /> Nuevo Predio
                      </Button>
                    </div>
                    <ul className="space-y-2">
                      {predios.map((pr) => (
                        <li
                          key={pr.id}
                          className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-foreground">{pr.nombre}</div>
                            <div className="text-xs text-muted-foreground">
                              {pr.ciudadNombre}, {pr.comunaNombre} • ROL: {pr.rol}
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-foreground/90 hover:text-foreground"
                              onClick={() => openEditPredio(pr, prov.id)}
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
                                  title: 'Eliminar predio',
                                  description: `Se eliminará el predio "${pr.nombre}". Si tiene recepciones asociadas, no podrá eliminarse.`,
                                  action: () => deletePredio(pr.id),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      ))}
                      {predios.length === 0 && (
                        <li className="py-4 text-center text-sm text-muted-foreground">
                          {isSearching
                            ? 'Ningún predio coincide con la búsqueda.'
                            : 'Sin predios registrados.'}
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

      <Dialog open={provOpen} onOpenChange={setProvOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingProv ? 'Editar proveedor' : 'Nuevo proveedor'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmitProv} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rut">RUT</Label>
              <Input id="rut" value={provRut} onChange={(e) => setProvRut(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre</Label>
              <Input id="nombre" value={provNombre} onChange={(e) => setProvNombre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="precio">Precio pactado ($/m³ JAS)</Label>
              <Input
                id="precio"
                type="number"
                min={0}
                step={1}
                value={provPrecio}
                onChange={(e) => setProvPrecio(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Al guardar un monto distinto se crea un precio nuevo. Las guías anteriores conservan el precio que estaba vigente en su fecha.
              </p>
              {editingProv && editingProv.historial.length > 0 ? (
                <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                  {editingProv.historial.map((precio) => (
                    <li key={precio.id} className="flex justify-between gap-3">
                      <span>{formatDateCL(precio.createdAt)}</span>
                      <span className="tabular-nums text-foreground">
                        {formatPesosCL(precio.precioM3Jas)} / m³
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <Button type="submit" disabled={provPending} className="bg-primary">
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={predOpen} onOpenChange={setPredOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingPred ? 'Editar' : 'Nuevo'} predio</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmitPred} className="space-y-3">
            <div>
              <Label>Proveedor</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={predProvId}
                onChange={(e) => setPredProvId(e.target.value)}
                required
              >
                {initial.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Región</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={regId}
                onChange={(e) => {
                  setRegId(e.target.value)
                  setCiuId('')
                  setComId('')
                }}
                required
              >
                <option value="">—</option>
                {regiones.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Ciudad</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={ciuId}
                onChange={(e) => {
                  setCiuId(e.target.value)
                  setComId('')
                }}
                required
              >
                <option value="">—</option>
                {ciudadesFiltradas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Comuna</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={comId}
                onChange={(e) => setComId(e.target.value)}
                required
              >
                <option value="">—</option>
                {comunasFiltradas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Nombre predio</Label>
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </div>
            <div>
              <Label>Certificación (opcional)</Label>
              <Input
                value={cert}
                onChange={(e) => setCert(e.target.value)}
                placeholder="Ej. FSC, PEFC…"
              />
            </div>
            <div>
              <Label>Rol</Label>
              <Input value={rol} onChange={(e) => setRol(e.target.value)} required />
            </div>
            <Button type="submit" disabled={predPending} className="bg-primary">
              Guardar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
