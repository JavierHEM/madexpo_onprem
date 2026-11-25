'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getRecepcionValorizado } from '@/lib/actions/recepcion-valorizado'
import {
  formatPesosCL,
  type ValorizadoReport,
} from '@/lib/recepcion-valorizado-report'
import type { ProveedorReportOption } from '@/lib/server/recepciones-report-data'
import { formatNumberChile } from '@/lib/format'
import { ArrowLeft, Download, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

function currentMonthValue(): string {
  const now = new Date()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${now.getFullYear()}-${m}`
}

export function ValorizadoReportClient({ proveedores }: { proveedores: ProveedorReportOption[] }) {
  const [mes, setMes] = useState(currentMonthValue())
  const [proveedorId, setProveedorId] = useState('')
  const [report, setReport] = useState<ValorizadoReport | null>(null)
  const [loading, setLoading] = useState(false)

  async function load(nextProveedor = proveedorId, nextMes = mes) {
    if (!nextProveedor) {
      setReport(null)
      return
    }
    const [anio, month] = nextMes.split('-').map(Number)
    if (!anio || !month) {
      toast.error('Seleccione un mes válido')
      return
    }
    setLoading(true)
    try {
      const res = await getRecepcionValorizado({ proveedorId: nextProveedor, anio, mes: month })
      if ('error' in res) {
        toast.error(res.error)
        setReport(null)
        return
      }
      setReport(res.data)
    } finally {
      setLoading(false)
    }
  }

  async function exportExcel() {
    if (!report || report.predios.length === 0) {
      toast.error('No hay recepciones para exportar en el mes seleccionado.')
      return
    }
    try {
      (await import('@/lib/recepcion-valorizado-export')).exportRecepcionValorizadoExcel(report)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  async function exportPdf() {
    if (!report || report.predios.length === 0) {
      toast.error('No hay recepciones para exportar en el mes seleccionado.')
      return
    }
    try {
      await (await import('@/lib/recepcion-valorizado-export-pdf')).exportRecepcionValorizadoPdf(report)
    } catch {
      toast.error('No se pudo generar el archivo de exportación')
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
          <Link href="/dashboard/reportes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a reportes
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Valorizado de recepción</h1>
          <p className="mt-1 text-muted-foreground">
            Monto de factura estimado con el precio pactado que estaba vigente en la fecha de cada guía,
            más flete, bono y extras. El m³ es el JAS aceptado, sin rechazo.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Mes</span>
            <Input
              type="month"
              value={mes}
              onChange={(e) => {
                setMes(e.target.value)
                void load(proveedorId, e.target.value)
              }}
              className="w-44"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Proveedor</span>
            <select
              className="flex h-10 w-72 rounded-md border border-input bg-background px-3 text-sm"
              value={proveedorId}
              onChange={(e) => {
                setProveedorId(e.target.value)
                void load(e.target.value, mes)
              }}
            >
              <option value="">Seleccione proveedor</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
          {loading ? <Loader2 className="mb-2 h-4 w-4 animate-spin text-muted-foreground" /> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={exportExcel} disabled={!report}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button type="button" onClick={exportPdf} disabled={!report}>
            <FileText className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
        </div>
      </div>

      {report ? (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">
            {report.proveedorNombre} · RUT {report.proveedorRut} · {report.mesLabel} ·{' '}
            {report.preciosAplicados.length === 1
              ? `Precio pactado ${formatPesosCL(report.preciosAplicados[0] ?? 0)} / m³ JAS`
              : report.preciosAplicados.length > 1
                ? `Precios del mes: ${report.preciosAplicados.map((precio) => formatPesosCL(precio)).join(', ')}`
                : 'Sin precio pactado en las guías del mes'}
          </p>

          {report.predios.length === 0 ? (
            <div className="rounded-lg border border-border bg-card px-6 py-10 text-center text-muted-foreground">
              No hay recepciones de este proveedor en el mes seleccionado.
            </div>
          ) : (
            report.predios.map((predio) => (
              <section key={predio.predioId} className="space-y-3">
                <h2 className="text-lg font-semibold text-foreground">
                  {predio.predioNombre}{' '}
                  <span className="text-sm font-normal text-muted-foreground">Rol {predio.predioRol}</span>
                </h2>
                <div className="overflow-hidden rounded-lg border border-border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Diámetro</TableHead>
                        <TableHead className="text-right">Cantidad trozos</TableHead>
                        <TableHead className="text-right">m³ JAS</TableHead>
                        <TableHead className="text-right">Valor cosecha</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {predio.diametros.map((d) => (
                        <TableRow key={`${predio.predioId}-${d.diametro}`}>
                          <TableCell>{d.diametro}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumberChile(d.cantidad)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumberChile(d.mts3, 3)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatPesosCL(d.valorCosecha)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell className="font-medium">Total trozos</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatNumberChile(predio.cantidad)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatNumberChile(predio.mts3, 3)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatPesosCL(predio.montoRecepcion)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
                <dl className="grid max-w-md gap-1 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt>Monto recepción</dt>
                    <dd className="tabular-nums">{formatPesosCL(predio.montoRecepcion)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Flete</dt>
                    <dd className="tabular-nums">{formatPesosCL(predio.montoFlete)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>Bono</dt>
                    <dd className="tabular-nums">{formatPesosCL(predio.montoBono)}</dd>
                  </div>
                  {predio.extras.map((extra) => (
                    <div key={extra.concepto} className="flex justify-between gap-4">
                      <dt>{extra.concepto}</dt>
                      <dd className="tabular-nums">{formatPesosCL(extra.monto)}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-4 border-t border-border pt-1">
                    <dt>Total condiciones extras</dt>
                    <dd className="tabular-nums">{formatPesosCL(predio.totalExtras)}</dd>
                  </div>
                  <div className="flex justify-between gap-4 font-semibold">
                    <dt>Monto factura</dt>
                    <dd className="tabular-nums">{formatPesosCL(predio.montoFactura)}</dd>
                  </div>
                </dl>
              </section>
            ))
          )}

          {report.predios.length > 1 ? (
            <p className="text-sm font-medium text-foreground">
              Total proveedor {formatPesosCL(report.totales.montoFactura)}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
