import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatDateTimeCL } from '@/lib/date'
import { formatNumberChile } from '@/lib/format'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import {
  getInventarioScorecardGlobal,
  getInventarioScorecardWhere,
} from '@/lib/server/inventario-scorecard'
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
import { InventarioSearch } from '@/components/inventario/inventario-search'

type SearchParams = { q?: string }

export default async function InventarioStockPaquetesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { q: rawQ } = await searchParams
  const q = rawQ?.trim() ?? ''

  const where = q
    ? {
        OR: [
          { paquete: { codigoQr: { contains: q, mode: 'insensitive' as const } } },
          { paquete: { etiqueta: { contains: q, mode: 'insensitive' as const } } },
        ],
      }
    : {}

  const [rows, globalKpi, filtroKpi] = await Promise.all([
    prisma.inventario.findMany({
      where,
      include: {
        paquete: {
          include: {
            aserrioDetalle: { include: { producto: true } },
          },
        },
      },
      orderBy: { fechaUltimaActualizacion: 'desc' },
      take: 500,
    }),
    getInventarioScorecardGlobal(),
    q ? getInventarioScorecardWhere(where) : null,
  ])

  let totalM3Tabla = 0
  for (const r of rows) {
    totalM3Tabla += m3DesdePaquete(r.paquete)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stock por paquete (aserradero)</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Vista de la tabla <strong className="text-foreground">inventario</strong> ligada a paquetes de aserradero
            (stock operativo en esta tabla). En planta el mismo bien puede haber tenido otros QR en re-aserrío o
            remanufactura; aquí solo se listan filas de inventario asociadas a códigos de paquete aserradero.
            Para{' '}
            <Link href="/dashboard/inventario" className="text-primary underline underline-offset-2">
              toma de inventario por sector
            </Link>{' '}
            use el flujo principal. Para salidas:{' '}
            <Link href="/dashboard/ventas-salidas" className="text-primary underline underline-offset-2">
              Salidas
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/inventario">Toma de inventario</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard/ventas-salidas">Ir a salidas</Link>
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Resumen general</h2>
          <KpiScorecardStrip
            items={[
              {
                label: 'Filas en inventario',
                value: String(globalKpi.filas),
                hint: 'Registros en tabla inventario',
              },
              {
                label: 'Piezas (cantidad)',
                value: formatNumberChile(globalKpi.piezasTotales, 0),
                hint: 'Suma cantidad actual',
              },
              {
                label: 'm³ estimado',
                value: formatNumberChile(globalKpi.m3Estimado, 3),
                hint: 'Por paquete y producto',
                variant: 'primary',
              },
              {
                label: 'Paquetes activos',
                value: String(globalKpi.paquetesActivos),
                hint: 'Estado activo o sin marcar',
              },
            ]}
          />
        </div>

        {filtroKpi && q ? (
          <div>
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
              Resultado de búsqueda “{q}”
            </h2>
            <KpiScorecardStrip
              items={[
                {
                  label: 'Filas que coinciden',
                  value: String(filtroKpi.filas),
                },
                {
                  label: 'Piezas (filtro)',
                  value: formatNumberChile(filtroKpi.piezasTotales, 0),
                },
                {
                  label: 'm³ estimado (filtro)',
                  value: formatNumberChile(filtroKpi.m3Estimado, 3),
                  variant: 'primary',
                },
              ]}
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-muted/30 px-4 py-3 text-sm">
        <span>
          Mostrando hasta <strong className="text-foreground">{rows.length}</strong> filas en tabla
          {q ? ` · filtro “${q}”` : ''}
          {rows.length > 0 ? (
            <>
              {' '}
              · m³ en esta vista:{' '}
              <strong className="text-foreground">{formatNumberChile(totalM3Tabla, 3)}</strong>
            </>
          ) : null}
        </span>
        <InventarioSearch initialQuery={q} basePath="/dashboard/inventario/stock-paquetes" />
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código QR</TableHead>
              <TableHead>Etiqueta</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead className="text-right">Cantidad</TableHead>
              <TableHead className="text-right">m³ est.</TableHead>
              <TableHead>Estado paquete</TableHead>
              <TableHead>Última act.</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">
                  {q
                    ? 'Sin resultados para la búsqueda.'
                    : 'No hay filas en inventario. El stock se asocia a paquetes de aserradero cuando exista registro en esta tabla.'}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => {
                const pak = r.paquete
                const m3 = m3DesdePaquete(pak)
                const prod = pak.aserrioDetalle?.producto
                return (
                  <TableRow key={r.id.toString()}>
                    <TableCell className="font-mono text-xs">{pak.codigoQr}</TableCell>
                    <TableCell className="max-w-[180px] truncate text-sm">{pak.etiqueta}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm">{prod?.nombre ?? '—'}</TableCell>
                    <TableCell className="text-right">{r.cantidadActual}</TableCell>
                    <TableCell className="text-right">{formatNumberChile(m3, 3)}</TableCell>
                    <TableCell className="text-sm">{pak.estado ?? '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTimeCL(r.fechaUltimaActualizacion)}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        Re-aserrío y remanufactura no usan esta tabla de inventario; consulte los módulos de cada sector.
      </p>
    </div>
  )
}
