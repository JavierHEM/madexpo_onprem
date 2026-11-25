'use client'

import { useCallback, useState } from 'react'
import { EncabezadoEmpresaPrint } from '@/components/empresa/encabezado-empresa-print'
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
import { PaqueteEtiquetaDialog } from '@/components/aserrio/paquete-etiqueta-dialog'
import { buscarPaqueteQr } from '@/lib/actions/consulta-qr'
import type { ConsultaQrResult } from '@/lib/consulta-qr-types'
import { origenLabel } from '@/lib/consulta-qr-types'
import { formatDateCL, formatDateTimeCL } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { Loader2, Printer, QrCode, Search, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import dynamic from 'next/dynamic'

const PaqueteQrScanner = dynamic(
  () => import('@/components/reaserrio/paquete-qr-scanner').then((m) => m.PaqueteQrScanner),
  { ssr: false }
)

function fmtFechaMov(fecha: string) {
  if (!fecha) return '—'
  return fecha.length <= 10 ? formatDateCL(fecha) : formatDateTimeCL(fecha)
}

function estadoBadge(estado: string | null) {
  const e = (estado ?? 'activo').toLowerCase()
  const activo = e === 'activo' || e === 'en_proceso'
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        activo ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-muted text-muted-foreground'
      )}
    >
      {estado ?? 'activo'}
    </span>
  )
}

export function ConsultaQrClient() {
  const [codigo, setCodigo] = useState('')
  const [pending, setPending] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [result, setResult] = useState<ConsultaQrResult | null>(null)
  const [etiquetaOpen, setEtiquetaOpen] = useState(false)

  function imprimirFicha() {
    document.documentElement.classList.add('printing-consulta-qr')
    document.body.classList.add('printing-consulta-qr')
    const cleanup = () => {
      document.documentElement.classList.remove('printing-consulta-qr')
      document.body.classList.remove('printing-consulta-qr')
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => window.print())
    })
  }

  const buscar = useCallback(async (raw: string) => {
    const q = raw.trim()
    if (!q) {
      toast.error('Ingrese un código o escanee el QR')
      return
    }
    setPending(true)
    setResult(null)
    try {
      const res = await buscarPaqueteQr(q)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      setResult(res.data)
      setCodigo(q)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Error al consultar')
    } finally {
      setPending(false)
    }
  }, [])

  function onScan(text: string) {
    setCodigo(text)
    void buscar(text)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end print:hidden">
        <div className="flex-1 space-y-2">
          <Label htmlFor="codigo-consulta">Código QR o etiqueta</Label>
          <div className="flex gap-2">
            <Input
              id="codigo-consulta"
              placeholder="Ej. código QR, COD … o texto de etiqueta"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void buscar(codigo)
              }}
              disabled={pending}
              className="font-mono text-sm"
            />
            <Button type="button" onClick={() => void buscar(codigo)} disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span className="ml-2 hidden sm:inline">Buscar</span>
            </Button>
            <Button type="button" variant="outline" onClick={() => setScannerOpen(true)} disabled={pending}>
              <QrCode className="h-4 w-4" />
              <span className="ml-2 hidden sm:inline">Escanear</span>
            </Button>
          </div>
        </div>
      </div>

      {!result && !pending && (
        <p className="text-sm text-muted-foreground print:hidden">
          Ingrese el código impreso en la etiqueta o escanee el QR del paquete para ver producto, estado, historial y
          movimientos registrados en el sistema.
        </p>
      )}

      {result && (
        <div className="consulta-qr-print space-y-6" data-consulta-qr-print>
          <EncabezadoEmpresaPrint className="hidden print:block" titulo="Ficha de paquete" />
          <div className="hidden print:block print:mb-4">
            <h2 className="text-lg font-bold">Consulta de trazabilidad — SIGO Madexpo</h2>
            <p className="text-sm text-neutral-600">
              Consultado: {formatDateTimeCL(new Date())} · Código: {result.paquete.codigoQr}
            </p>
            <p className="text-sm text-neutral-600">
              Sector origen: {result.paquete.sectorOrigen} · Sector actual: {result.paquete.sectorActual}
              {result.paquete.sectorActualDetalle ? ` (${result.paquete.sectorActualDetalle})` : null}
            </p>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
            <div>
              <h2 className="text-xl font-semibold">Paquete encontrado</h2>
              <p className="text-sm text-muted-foreground">
                QR consultado: {estadoBadge(result.paquete.estado)}
                {!result.paquete.qrConsultadoEsVigente && (
                  <span className="ml-2 text-amber-700 dark:text-amber-400">· QR inhabilitado</span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={imprimirFicha}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir ficha
              </Button>
              <Button type="button" onClick={() => setEtiquetaOpen(true)}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir etiqueta
              </Button>
            </div>
          </div>

          {!result.paquete.qrConsultadoEsVigente && result.paquete.sectorActual === 'Salida' && (
            <div className="flex gap-3 rounded-lg border border-blue-300/80 bg-blue-50 p-4 text-sm text-blue-950 dark:border-blue-700 dark:bg-blue-950/30 dark:text-blue-100 print:border-neutral-400 print:bg-neutral-50 print:text-black">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Paquete en salida</p>
                <p className="mt-1 text-blue-900/90 dark:text-blue-100/90 print:text-neutral-700">
                  Este paquete fue vendido / despachado y ya no está en circulación operativa.
                  {result.paquete.sectorActualDetalle ? ` ${result.paquete.sectorActualDetalle}` : null}
                </p>
              </div>
            </div>
          )}

          {!result.paquete.qrConsultadoEsVigente && result.paquete.sectorActual !== 'Salida' && (
            <div className="flex gap-3 rounded-lg border border-amber-300/80 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100 print:border-neutral-400 print:bg-neutral-50 print:text-black">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Este QR ya no está habilitado</p>
                <p className="mt-1 text-amber-900/90 dark:text-amber-100/90 print:text-neutral-700">
                  El paquete ingresó a un nuevo sector o fue reemplazado por una nueva etiqueta. Use el código vigente
                  {result.paquete.codigoQrVigente ? (
                    <>
                      {' '}
                      <span className="font-mono font-semibold">{result.paquete.codigoQrVigente}</span>
                    </>
                  ) : null}{' '}
                  para operaciones actuales.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoItem label="Código QR consultado" value={result.paquete.codigoQr} mono />
            <InfoItem label="Estado QR" value={result.paquete.estado ?? 'activo'} />
            <InfoItem label="Sector origen" value={result.paquete.sectorOrigen} emphasize />
            <InfoItem label="Sector actual" value={result.paquete.sectorActual} emphasize />
            {result.paquete.sectorActualDetalle ? (
              <InfoItem label="Detalle ubicación" value={result.paquete.sectorActualDetalle} className="sm:col-span-2" />
            ) : null}
            {result.paquete.codigoQrVigente &&
            result.paquete.codigoQrVigente !== result.paquete.codigoQr ? (
              <InfoItem label="QR vigente" value={result.paquete.codigoQrVigente} mono />
            ) : null}
            <InfoItem label="Producto" value={result.paquete.productoNombre ?? '—'} />
            <InfoItem label="Categoría" value={result.paquete.categoriaNombre ?? '—'} />
            <InfoItem label="Centro de costo" value={result.paquete.centroCostoNombre ?? '—'} />
            <InfoItem label="Máquina" value={result.paquete.maquinaNombre ?? '—'} />
            <InfoItem label="Piezas" value={String(result.paquete.cantidadPiezas)} />
            <InfoItem label="Volumen (m³ JAS)" value={formatNumberChile(result.paquete.m3, 4)} />
            <InfoItem label="Fecha producción" value={result.paquete.fechaProduccion ?? '—'} />
            <InfoItem label="Tipo salida" value={result.paquete.tipoSalida ?? '—'} />
            {(result.paquete.espesor ?? result.paquete.largo ?? result.paquete.ancho) ? (
              <InfoItem
                label="Dimensiones (mm)"
                value={`${result.paquete.espesor ?? '—'} × ${result.paquete.largo ?? '—'} × ${result.paquete.ancho ?? '—'}`}
              />
            ) : null}
          </div>

          <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground print:text-[10pt] print:text-neutral-700">
            <p className="font-medium text-foreground print:text-black">Etiqueta completa</p>
            <p className="mt-1 break-all font-mono">{result.paquete.etiqueta}</p>
          </div>

          {result.historialQr.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-base font-semibold">Historial de códigos QR</h3>
              <p className="text-sm text-muted-foreground print:text-neutral-600">
                Cadena de etiquetas: al ingresar a un nuevo sector el QR anterior queda inhabilitado y se genera uno
                nuevo. Si el paquete ingresó a salida, fue vendido / despachado.
              </p>
              <div className="overflow-hidden rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>#</TableHead>
                      <TableHead>Sector creación</TableHead>
                      <TableHead>Código QR</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>QR habilitado</TableHead>
                      <TableHead>Notas</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.historialQr.map((h) => (
                      <TableRow
                        key={h.codigoQr}
                        className={cn(h.esConsultado && 'bg-primary/5')}
                      >
                        <TableCell>{h.orden}</TableCell>
                        <TableCell>{h.sectorCreacion}</TableCell>
                        <TableCell className="font-mono text-xs">{h.codigoQr}</TableCell>
                        <TableCell>{estadoBadge(h.estado)}</TableCell>
                        <TableCell>
                          {h.qrHabilitado ? (
                            <span className="text-emerald-700 dark:text-emerald-400">Sí</span>
                          ) : (
                            <span className="text-muted-foreground">No</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {h.esConsultado && <span className="font-medium">Consultado · </span>}
                          {h.motivoInhabilitacion ?? '—'}
                          {h.reemplazadoPorCodigos.length > 0 && (
                            <span className="mt-1 block font-mono text-xs text-muted-foreground">
                              → {h.reemplazadoPorCodigos.join(', ')}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {result.historialQr.length === 0 && result.vinculados.length > 1 && (
            <div className="space-y-2">
              <h3 className="text-base font-semibold">Paquetes vinculados</h3>
              <div className="overflow-hidden rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Rol</TableHead>
                      <TableHead>Origen</TableHead>
                      <TableHead>Código QR</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.vinculados.map((v) => (
                      <TableRow key={v.codigoQr}>
                        <TableCell className="capitalize">{v.rol}</TableCell>
                        <TableCell>{origenLabel(v.origen)}</TableCell>
                        <TableCell className="font-mono text-xs">{v.codigoQr}</TableCell>
                        <TableCell>{estadoBadge(v.estado)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-base font-semibold">Historial y movimientos</h3>
            {result.movimientos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin movimientos registrados además de la producción.</p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Fecha</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Sector</TableHead>
                      <TableHead>Detalle</TableHead>
                      <TableHead>Referencia</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.movimientos.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="whitespace-nowrap text-sm">{fmtFechaMov(m.fecha)}</TableCell>
                        <TableCell className="text-sm font-medium">{m.tipo}</TableCell>
                        <TableCell className="text-sm">{m.sector}</TableCell>
                        <TableCell className="text-sm">{m.detalle}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{m.referencia ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      )}

      <PaqueteQrScanner open={scannerOpen} onOpenChange={setScannerOpen} onScan={onScan} />

      {result && (
        <PaqueteEtiquetaDialog
          open={etiquetaOpen}
          onOpenChange={setEtiquetaOpen}
          codigoQr={result.impresion.codigoQr}
          etiqueta={result.impresion.etiqueta}
          cantidadPiezas={result.impresion.cantidadPiezas}
          fechaProduccion={result.impresion.fechaProduccion}
          maquinaNombre={result.impresion.maquinaNombre}
          productoNombre={result.impresion.productoNombre}
          m3={result.impresion.m3}
        />
      )}
    </div>
  )
}

function InfoItem({
  label,
  value,
  mono,
  emphasize,
  className,
}: {
  label: string
  value: string
  mono?: boolean
  emphasize?: boolean
  className?: string
}) {
  return (
    <div className={className}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-0.5 text-sm font-medium text-foreground',
          mono && 'break-all font-mono text-xs',
          emphasize && 'text-base font-semibold'
        )}
      >
        {value}
      </p>
    </div>
  )
}
