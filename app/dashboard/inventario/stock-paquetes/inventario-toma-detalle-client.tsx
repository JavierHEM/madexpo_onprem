'use client'

import Link from 'next/link'
import { KpiScorecardStrip } from '@/components/kpi/kpi-scorecard-strip'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateCL } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import type { InventarioTomaDetalle } from '@/lib/inventario-tomas-types'
import { CanEdit } from '@/components/auth/can-edit'
import { Download, Pencil } from 'lucide-react'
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
    }))
    let XLSX: typeof import('xlsx')
    try {
      XLSX = await import('xlsx')
    } catch {
      toast.error('No se pudo cargar el exportador de Excel')
      return
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Detalle')
    XLSX.writeFile(wb, `${fileBase}_detalle.xlsx`)
  }

  return (
    <div className="space-y-6">
      <KpiScorecardStrip
        items={[
          { label: 'Líneas', value: String(toma.lineasCount) },
          {
            label: 'Piezas totales',
            value: formatNumberChile(toma.totalPiezas, 0),
            variant: 'primary',
          },
          {
            label: 'm³ estimado',
            value: formatNumberChile(toma.totalM3, 3),
            hint: 'Por producto y piezas',
          },
          { label: 'Productos', value: String(productosDistintos) },
        ]}
      />

      <div className="flex flex-wrap gap-2">
        <CanEdit>
          <Button asChild className="gap-2">
            <Link href={editHref}>
              <Pencil className="h-4 w-4" />
              Editar inventario
            </Link>
          </Button>
        </CanEdit>
        <Button type="button" variant="outline" className="gap-2" onClick={exportDetalle}>
          <Download className="h-4 w-4" />
          Exportar Excel
        </Button>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold">Líneas del inventario</h2>
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead className="text-right">Piezas</TableHead>
                <TableHead>QR / Origen</TableHead>
                <TableHead className="text-right">m³</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {toma.lineas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    Sin líneas registradas.
                  </TableCell>
                </TableRow>
              ) : (
                toma.lineas.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                        {l.tipo === 'qr' ? 'QR' : 'Manual'}
                      </span>
                    </TableCell>
                    <TableCell>{l.productoNombre}</TableCell>
                    <TableCell className="text-right">{l.cantidadPiezas}</TableCell>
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
                    <TableCell className="text-right">{formatNumberChile(l.mts3Linea, 3)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Toma del {formatDateCL(toma.fechaInventario)} · {toma.sectorNombre} / {toma.subsectorNombre} ·{' '}
        {toma.responsableNombre}
      </p>
    </div>
  )
}
