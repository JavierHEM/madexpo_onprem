'use client'

import Link from 'next/link'
import { ExportButtons, KpiCard, KpiGrid, TableEmptyRow, TableShell } from '@/components/app'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import { FMT_ENTERO_EXCEL, FMT_M3_EXCEL, hojaDetalleConResumen } from '@/lib/excel-resumen-centro'
import type { InventarioTomaDetalle } from '@/lib/inventario-tomas-types'
import { CanEdit } from '@/components/auth/can-edit'
import { Pencil } from 'lucide-react'
import { toast } from 'sonner'

function slugDetalle(toma: InventarioTomaDetalle) {
  const f = toma.fechaInventario.replace(/-/g, '')
  return `inventario_${toma.id}_${f}`
}

export function InventarioTomaDetalleClient({
  toma,
  editHref,
}: {
  toma: InventarioTomaDetalle
  editHref: string
}) {
  const fileBase = slugDetalle(toma)
  const productosDistintos = new Set(
    toma.lineas.map((l) => l.productoNombre).filter((n) => n && n !== '—')
  ).size

  async function exportDetalle() {
    const data = toma.lineas.map((l) => ({
      Tipo: l.tipo === 'qr' ? 'QR' : 'Manual',
      Producto: l.productoNombre,
      Piezas: l.cantidadPiezas,
      'Código QR': l.codigoQr ?? '',
      Origen: l.origenPaquete ?? '',
      'm³ línea': l.mts3Linea,
      'Centro de costo': l.centroCosto ?? '',
    }))
    const resumen = toma.lineas.map((l) => ({
      centro: l.centroCosto,
      producto: l.productoNombre,
      m3: l.mts3Linea,
      piezas: l.cantidadPiezas,
      paquete: l.codigoQr,
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, hojaDetalleConResumen(XLSX, data, resumen, {
        columnas: ['Tipo', 'Producto', 'Piezas', 'Código QR', 'Origen', 'm³ línea', 'Centro de costo'],
        anchos: [8, 40, 9, 24, 16, 12, 16],
        formatos: { 'm³ línea': FMT_M3_EXCEL, Piezas: FMT_ENTERO_EXCEL },
      }),
      'Detalle'
    )
    XLSX.writeFile(wb, `${fileBase}_detalle.xlsx`)
  }

  return (
    <div className="space-y-6">
      <KpiGrid>
        <KpiCard label="Líneas" value={fmtEntero(toma.lineasCount)} />
        <KpiCard label="Piezas totales" value={fmtEntero(toma.totalPiezas)} tone="primary" />
        <KpiCard label="m³ estimado" value={fmtM3(toma.totalM3)} hint="Por producto y piezas" />
        <KpiCard label="Productos" value={fmtEntero(productosDistintos)} />
      </KpiGrid>

      <div className="flex flex-wrap gap-2 print:hidden">
        <CanEdit>
          <Button asChild>
            <Link href={editHref}>
              <Pencil aria-hidden />
              Editar inventario
            </Link>
          </Button>
        </CanEdit>
        <ExportButtons onExcel={exportDetalle} />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Líneas del inventario</h2>
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead className="text-right">Piezas</TableHead>
                <TableHead>QR / origen</TableHead>
                <TableHead>Centro</TableHead>
                <TableHead className="text-right">m³</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {toma.lineas.length === 0 ? (
                <TableEmptyRow colSpan={6}>Sin líneas registradas.</TableEmptyRow>
              ) : (
                toma.lineas.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                        {l.tipo === 'qr' ? 'QR' : 'Manual'}
                      </span>
                    </TableCell>
                    <TableCell>{l.productoNombre}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(l.cantidadPiezas)}</TableCell>
                    <TableCell className="max-w-[240px]">
                      {l.codigoQr ? (
                        <span className="block truncate font-mono text-xs">{l.codigoQr}</span>
                      ) : null}
                      {l.origenPaquete ? (
                        <span className="text-xs text-muted-foreground">{l.origenPaquete}</span>
                      ) : (
                        !l.codigoQr && <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{l.centroCosto ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtM3(l.mts3Linea)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableShell>
      </section>

      <p className="text-xs text-muted-foreground">
        Toma del {fmtFecha(toma.fechaInventario)} · {toma.sectorNombre} / {toma.subsectorNombre} ·{' '}
        {toma.responsableNombre}
      </p>
    </div>
  )
}
