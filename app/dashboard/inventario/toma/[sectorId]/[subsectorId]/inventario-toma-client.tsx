'use client'

import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { guardarInventarioToma } from '@/lib/actions/inventario-tomas'
import { resolveQrInventario } from '@/lib/actions/inventario-resolve-qr'
import { Camera, Hash, Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

const PaqueteQrScanner = dynamic(
  () => import('@/components/reaserrio/paquete-qr-scanner').then((m) => m.PaqueteQrScanner),
  { ssr: false }
)

type ProductoOpt = { id: string; nombre: string }

type UiLine =
  | {
      key: string
      tipo: 'qr'
      codigoQr: string
      origenPaquete: 'aserradero' | 're_aserrío' | 'remanufactura'
      productoId: string
      productoNombre: string
      cantidadPiezas: number
      aserrioPaqueteId: string | null
      reaserrioPaqueteId: string | null
      remanufacturaPaqueteId: string | null
    }
  | {
      key: string
      tipo: 'manual'
      productoId: string
      productoNombre: string
      cantidadPiezas: number
      q: string
    }

function newKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

export function InventarioTomaClient({
  sectorId,
  subsectorId,
  productos,
  defaultResponsable,
}: {
  sectorId: string
  subsectorId: string
  productos: ProductoOpt[]
  defaultResponsable: string
}) {
  const router = useRouter()
  const [scannerOpen, setScannerOpen] = useState(false)
  const [fechaInventario, setFechaInventario] = useState(() => {
    const d = new Date()
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  })
  const [responsable, setResponsable] = useState(defaultResponsable)
  const [lineas, setLineas] = useState<UiLine[]>([])
  const [qrSeen, setQrSeen] = useState<Set<string>>(() => new Set())
  const [codigoManual, setCodigoManual] = useState('')
  const [addingCodigo, setAddingCodigo] = useState(false)
  const [saving, setSaving] = useState(false)

  function filtradosParaQ(q: string) {
    const s = q.trim().toLowerCase()
    if (!s) return productos.slice(0, 80)
    return productos.filter((p) => p.nombre.toLowerCase().includes(s)).slice(0, 80)
  }

  /** Resuelve QR o texto (código, etiqueta) y agrega línea tipo paquete. */
  async function addPaqueteByCodigo(raw: string): Promise<boolean> {
    const code = raw.trim()
    if (!code) return false
    try {
      const pak = await resolveQrInventario(code)
      const prod = pak.producto
      if (!prod) {
        toast.error('Paquete sin producto asociado')
        return false
      }
      let blocked = false
      setLineas((prev) => {
        if (prev.some((l) => l.tipo === 'qr' && l.codigoQr === pak.codigoQr)) {
          blocked = true
          return prev
        }
        return [
          ...prev,
          {
            key: newKey(),
            tipo: 'qr',
            codigoQr: pak.codigoQr,
            origenPaquete: pak.origen,
            productoId: prod.id,
            productoNombre: prod.nombre,
            cantidadPiezas: pak.cantidadPiezas,
            aserrioPaqueteId: pak.aserrioPaqueteId,
            reaserrioPaqueteId: pak.reaserrioPaqueteId,
            remanufacturaPaqueteId: pak.remanufacturaPaqueteId,
          },
        ]
      })
      if (blocked) {
        toast.message('Este paquete ya fue agregado en esta sesión')
        return false
      }
      setQrSeen((prev) => new Set(prev).add(pak.codigoQr))
      toast.success('Paquete agregado')
      return true
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo leer el código')
      return false
    }
  }

  async function agregarCodigoManual() {
    if (addingCodigo) return
    const trimmed = codigoManual.trim()
    if (!trimmed) return
    setAddingCodigo(true)
    try {
      const ok = await addPaqueteByCodigo(trimmed)
      if (ok) setCodigoManual('')
    } finally {
      setAddingCodigo(false)
    }
  }

  function addManual() {
    setLineas((prev) => [
      ...prev,
      {
        key: newKey(),
        tipo: 'manual',
        productoId: '',
        productoNombre: '',
        cantidadPiezas: 0,
        q: '',
      },
    ])
  }

  function removeLine(key: string) {
    setLineas((prev) => {
      const ln = prev.find((l) => l.key === key)
      if (ln && ln.tipo === 'qr') {
        setQrSeen((s) => {
          const n = new Set(s)
          n.delete(ln.codigoQr)
          return n
        })
      }
      return prev.filter((l) => l.key !== key)
    })
  }

  function updateManual(
    key: string,
    patch: Partial<Pick<Extract<UiLine, { tipo: 'manual' }>, 'productoId' | 'cantidadPiezas' | 'q'>>
  ) {
    setLineas((prev) =>
      prev.map((l) => {
        if (l.key !== key || l.tipo !== 'manual') return l
        const next: Extract<UiLine, { tipo: 'manual' }> = { ...l, ...patch }
        if (patch.productoId != null) {
          const p = productos.find((x) => x.id === patch.productoId)
          next.productoNombre = p?.nombre ?? ''
        }
        return next
      })
    )
  }

  async function onGuardar() {
    if (!responsable.trim()) {
      toast.error('Indique el responsable')
      return
    }
    const built: Parameters<typeof guardarInventarioToma>[0]['lineas'] = []
    for (const ln of lineas) {
      if (ln.tipo === 'manual') {
        if (!ln.productoId || ln.cantidadPiezas <= 0) {
          toast.error('Complete todas las líneas manuales (producto y piezas)')
          return
        }
        built.push({
          tipo: 'manual',
          productoId: ln.productoId,
          cantidadPiezas: Math.trunc(ln.cantidadPiezas),
        })
      } else {
        built.push({
          tipo: 'qr',
          codigoQr: ln.codigoQr,
          origenPaquete: ln.origenPaquete,
          productoId: ln.productoId,
          cantidadPiezas: Math.trunc(ln.cantidadPiezas),
          aserrioPaqueteId: ln.aserrioPaqueteId,
          reaserrioPaqueteId: ln.reaserrioPaqueteId,
          remanufacturaPaqueteId: ln.remanufacturaPaqueteId,
        })
      }
    }
    if (built.length === 0) {
      toast.error('Agregue al menos una línea')
      return
    }
    setSaving(true)
    try {
      await guardarInventarioToma({
        sectorId,
        subsectorId,
        fechaInventario,
        responsableNombre: responsable.trim(),
        lineas: built,
      })
      toast.success('Inventario guardado')
      router.push('/dashboard/inventario')
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const consolidadoPreview = useMemo(() => {
    const m = new Map<string, { nombre: string; piezas: number }>()
    for (const ln of lineas) {
      const pid = ln.productoId
      if (!pid) continue
      const name = ln.productoNombre || '—'
      const piezas = ln.tipo === 'manual' ? Math.max(0, Math.trunc(ln.cantidadPiezas)) : Math.trunc(ln.cantidadPiezas)
      if (piezas <= 0) continue
      const cur = m.get(pid)
      if (cur) m.set(pid, { nombre: cur.nombre, piezas: cur.piezas + piezas })
      else m.set(pid, { nombre: name, piezas: piezas })
    }
    return Array.from(m.entries()).map(([id, v]) => ({ id, ...v }))
  }, [lineas])

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="fecha-inv">Fecha inventario</Label>
          <Input
            id="fecha-inv"
            type="date"
            value={fechaInventario}
            onChange={(e) => setFechaInventario(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="resp-inv">Responsable</Label>
          <Input
            id="resp-inv"
            value={responsable}
            onChange={(e) => setResponsable(e.target.value)}
            placeholder="Nombre y apellido"
            className="mt-1"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => setScannerOpen(true)} className="gap-2">
          <Camera className="h-4 w-4" />
          Escanear QR
        </Button>
        <Button type="button" variant="secondary" onClick={addManual} className="gap-2">
          <Plus className="h-4 w-4" />
          Línea manual
        </Button>
      </div>

      <div className="rounded-xl border bg-muted/10 p-4">
        <Label htmlFor="codigo-manual" className="text-sm font-medium">
          Código del paquete (manual)
        </Label>
        <p className="mb-2 text-xs text-muted-foreground">
          Pegue o escriba el mismo valor que trae el QR, la etiqueta o el código interno del paquete.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Input
            id="codigo-manual"
            value={codigoManual}
            onChange={(e) => setCodigoManual(e.target.value)}
            placeholder="Ej. código QR, etiqueta…"
            className="font-mono sm:max-w-xl"
            autoComplete="off"
            disabled={addingCodigo}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void agregarCodigoManual()
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            className="shrink-0 gap-2 sm:w-auto"
            disabled={addingCodigo || !codigoManual.trim()}
            onClick={() => void agregarCodigoManual()}
          >
            {addingCodigo ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Hash className="h-4 w-4" />
            )}
            Agregar por código
          </Button>
        </div>
      </div>

      <PaqueteQrScanner
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onScan={(text) => void addPaqueteByCodigo(text)}
      />

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Origen</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {lineas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
                  Sin líneas. Escanee un QR, ingrese el código del paquete o agregue una línea manual por
                  producto.
                </TableCell>
              </TableRow>
            ) : (
              lineas.map((ln) => (
                <TableRow key={ln.key}>
                  <TableCell className="text-sm">
                    {ln.tipo === 'qr' ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">QR</span>
                    ) : (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">Manual</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {ln.tipo === 'qr' ? (
                      <span className="text-sm font-medium">{ln.productoNombre}</span>
                    ) : (
                      <div className="space-y-2">
                        <Input
                          value={ln.q}
                          onChange={(e) => updateManual(ln.key, { q: e.target.value })}
                          placeholder="Buscar producto por nombre..."
                          className="max-w-md"
                        />
                        <select
                          className="flex h-10 w-full max-w-md rounded-md border border-input bg-background px-3 text-sm"
                          value={ln.productoId}
                          onChange={(e) => updateManual(ln.key, { productoId: e.target.value })}
                          required
                        >
                          <option value="">— Seleccione producto —</option>
                          {filtradosParaQ(ln.q).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {ln.tipo === 'qr' ? (
                      <span>{ln.cantidadPiezas}</span>
                    ) : (
                      <Input
                        type="number"
                        min={1}
                        className="ml-auto w-24 text-right"
                        value={ln.cantidadPiezas || ''}
                        onChange={(e) =>
                          updateManual(ln.key, { cantidadPiezas: parseInt(e.target.value, 10) || 0 })
                        }
                      />
                    )}
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate font-mono text-xs text-muted-foreground">
                    {ln.tipo === 'qr' ? ln.codigoQr : '—'}
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => removeLine(ln.key)}
                      aria-label="Quitar línea"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {consolidadoPreview.length > 0 ? (
        <div className="rounded-xl border bg-card p-4">
          <h3 className="mb-2 text-sm font-semibold">Vista previa consolidado (por producto)</h3>
          <ul className="space-y-1 text-sm">
            {consolidadoPreview.map((r) => (
              <li key={r.id} className="flex justify-between gap-4">
                <span className="min-w-0 truncate">{r.nombre}</span>
                <span className="shrink-0 font-medium">{r.piezas} piezas</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onGuardar} disabled={saving} className="min-w-[180px]">
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Guardando…
            </>
          ) : (
            'Guardar inventario'
          )}
        </Button>
      </div>
    </div>
  )
}
