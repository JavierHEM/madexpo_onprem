'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  addLineaSalidaDraft,
  anularSalidaDocumento,
  confirmarSalidaDocumento,
  deleteSalidaDraft,
  removeLineaSalidaDraft,
  updateSalidaDraft,
} from '@/lib/actions/salida-documentos'
import { formatDateTimeCL, nowDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/date'
import { SALIDA_DOC_ESTADO, SALIDA_TIPO, origenLabel, type SalidaOrigenKey } from '@/lib/salida-constants'
import { Trash2, Package } from 'lucide-react'

export type LineaVM = {
  id: string
  origenPaquete: string
  codigoQr: string
  etiqueta: string
}

export type DocVM = {
  id: string
  fechaHora: string
  cliente: string
  tipoSalida: string
  numeroGuia: string | null
  patenteVehiculo: string | null
  chofer: string | null
  observaciones: string | null
  estado: string
  lineas: LineaVM[]
}

export function VentaSalidaDocumento({
  initial,
  isAdmin,
}: {
  initial: DocVM
  isAdmin: boolean
}) {
  const router = useRouter()
  const [doc, setDoc] = useState(initial)
  const [fechaHora, setFechaHora] = useState(toDateTimeLocalValue(initial.fechaHora) || nowDateTimeLocalValue())
  const [cliente, setCliente] = useState(initial.cliente)
  const [tipoSalida, setTipoSalida] = useState(initial.tipoSalida)
  const [numeroGuia, setNumeroGuia] = useState(initial.numeroGuia ?? '')
  const [patente, setPatente] = useState(initial.patenteVehiculo ?? '')
  const [chofer, setChofer] = useState(initial.chofer ?? '')
  const [obs, setObs] = useState(initial.observaciones ?? '')
  const [codigo, setCodigo] = useState('')
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const borrador = doc.estado === SALIDA_DOC_ESTADO.borrador
  const confirmada = doc.estado === SALIDA_DOC_ESTADO.confirmada
  const anulada = doc.estado === SALIDA_DOC_ESTADO.anulada

  async function guardarCabecera() {
    setErr(null)
    setLoading(true)
    try {
      const iso = new Date(fechaHora).toISOString()
      await updateSalidaDraft({
        id: doc.id,
        fechaHora: iso,
        cliente,
        tipoSalida,
        numeroGuia: numeroGuia || undefined,
        patenteVehiculo: patente || undefined,
        chofer: chofer || undefined,
        observaciones: obs || undefined,
      })
      setDoc((d) => ({
        ...d,
        fechaHora: iso,
        cliente: cliente.trim(),
        tipoSalida,
        numeroGuia: numeroGuia || null,
        patenteVehiculo: patente || null,
        chofer: chofer || null,
        observaciones: obs || null,
      }))
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al guardar')
    } finally {
      setLoading(false)
    }
  }

  async function agregarLinea() {
    setErr(null)
    setLoading(true)
    try {
      await addLineaSalidaDraft(doc.id, codigo)
      setCodigo('')
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al agregar')
    } finally {
      setLoading(false)
    }
  }

  async function quitarLinea(lineaId: string) {
    setErr(null)
    setLoading(true)
    try {
      await removeLineaSalidaDraft(lineaId)
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  async function confirmar() {
    if (!confirm('¿Confirmar salida? Los paquetes quedarán marcados como salidos del sistema.')) return
    setErr(null)
    setLoading(true)
    try {
      const iso = new Date(fechaHora).toISOString()
      await updateSalidaDraft({
        id: doc.id,
        fechaHora: iso,
        cliente,
        tipoSalida,
        numeroGuia: numeroGuia || undefined,
        patenteVehiculo: patente || undefined,
        chofer: chofer || undefined,
        observaciones: obs || undefined,
      })
      await confirmarSalidaDocumento(doc.id)
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al confirmar')
    } finally {
      setLoading(false)
    }
  }

  async function anular() {
    if (!confirm('¿Anular esta salida confirmada? Solo administradores. Los paquetes volverán a estado activo.')) return
    setErr(null)
    setLoading(true)
    try {
      await anularSalidaDocumento(doc.id)
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al anular')
    } finally {
      setLoading(false)
    }
  }

  async function eliminarBorrador() {
    if (!confirm('¿Eliminar este borrador?')) return
    setLoading(true)
    try {
      await deleteSalidaDraft(doc.id)
      router.push('/dashboard/ventas-salidas')
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <p>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/dashboard/ventas-salidas" className="text-sm text-primary hover:underline">
            ← Salidas
          </Link>
          <Link href="/dashboard/inventario" className="text-sm text-muted-foreground hover:text-foreground">
            Inventario
          </Link>
        </span>
      </p>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Registro de salida</h1>
          <p className="text-sm text-muted-foreground">
            Documento de salida de paquetes (no reemplaza al ERP). Estado:{' '}
            <strong className="text-foreground">
              {anulada ? 'Anulada' : confirmada ? 'Confirmada' : 'Borrador'}
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {borrador && (
            <>
              <Button type="button" variant="outline" onClick={() => void eliminarBorrador()} disabled={loading}>
                Eliminar borrador
              </Button>
              <Button type="button" onClick={() => void confirmar()} disabled={loading}>
                Confirmar salida
              </Button>
            </>
          )}
          {confirmada && isAdmin && (
            <Button type="button" variant="destructive" onClick={() => void anular()} disabled={loading}>
              Anular salida
            </Button>
          )}
        </div>
      </div>

      {err && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {err}
        </div>
      )}

      <div className="grid gap-6 rounded-xl border bg-card p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Fecha y hora</Label>
            <Input
              type="datetime-local"
              value={fechaHora}
              onChange={(e) => setFechaHora(e.target.value)}
              disabled={!borrador}
            />
          </div>
          <div className="space-y-2">
            <Label>Tipo de salida</Label>
            <Select value={tipoSalida} onValueChange={setTipoSalida} disabled={!borrador}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SALIDA_TIPO.venta}>Venta</SelectItem>
                <SelectItem value={SALIDA_TIPO.traslado}>Traslado</SelectItem>
                <SelectItem value={SALIDA_TIPO.muestra}>Muestra</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label>Cliente / razón social</Label>
          <Input
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            placeholder="Nombre o razón social"
            disabled={!borrador}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>N° guía (opcional)</Label>
            <Input value={numeroGuia} onChange={(e) => setNumeroGuia(e.target.value)} disabled={!borrador} />
          </div>
          <div className="space-y-2">
            <Label>Patente (opcional)</Label>
            <Input value={patente} onChange={(e) => setPatente(e.target.value)} disabled={!borrador} />
          </div>
          <div className="space-y-2">
            <Label>Chofer (opcional)</Label>
            <Input value={chofer} onChange={(e) => setChofer(e.target.value)} disabled={!borrador} />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Observaciones</Label>
          <Input value={obs} onChange={(e) => setObs(e.target.value)} disabled={!borrador} />
        </div>
        {borrador && (
          <Button type="button" variant="secondary" onClick={() => void guardarCabecera()} disabled={loading}>
            Guardar encabezado
          </Button>
        )}
      </div>

      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Package className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-semibold">Paquetes</h2>
        </div>

        {borrador && (
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label>Código QR o etiqueta</Label>
              <Input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Escanear o pegar código"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void agregarLinea()
                  }
                }}
              />
            </div>
            <Button type="button" onClick={() => void agregarLinea()} disabled={loading || !codigo.trim()}>
              Agregar
            </Button>
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Origen</TableHead>
              <TableHead>Código</TableHead>
              <TableHead>Etiqueta</TableHead>
              {borrador && <TableHead className="w-24" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {doc.lineas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={borrador ? 4 : 3} className="text-muted-foreground">
                  Sin líneas. {borrador && 'Agregue paquetes por QR o código.'}
                </TableCell>
              </TableRow>
            ) : (
              doc.lineas.map((ln) => (
                <TableRow key={ln.id}>
                  <TableCell className="text-sm">{origenLabel(ln.origenPaquete as SalidaOrigenKey)}</TableCell>
                  <TableCell className="font-mono text-xs">{ln.codigoQr}</TableCell>
                  <TableCell className="max-w-xs truncate text-sm">{ln.etiqueta}</TableCell>
                  {borrador && (
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => void quitarLinea(ln.id)}
                        disabled={loading}
                        aria-label="Quitar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {!borrador && (
        <p className="text-xs text-muted-foreground">
          Creado / actualizado: {formatDateTimeCL(doc.fechaHora)}
        </p>
      )}
    </div>
  )
}
