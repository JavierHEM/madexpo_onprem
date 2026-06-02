import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  getInventarioTomasKpis,
  listInventarioTomas,
} from '@/lib/server/inventario-tomas-list'
import { mapInventarioTomaListRow } from '@/lib/inventario-tomas-map'
import { InventarioTomasListView } from './inventario-tomas-list-view'

type SearchParams = { desde?: string; hasta?: string }

export default async function InventarioStockPaquetesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { desde, hasta } = await searchParams
  const desdeVal = desde?.trim() || undefined
  const hastaVal = hasta?.trim() || undefined

  const [kpis, raw] = await Promise.all([
    getInventarioTomasKpis(desdeVal, hastaVal),
    listInventarioTomas(desdeVal, hastaVal),
  ])

  const rows = raw.map(mapInventarioTomaListRow)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ver inventarios</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Historial de tomas de inventario por sector y subsector. Cada registro incluye líneas de detalle
            (QR o manual) y un consolidado por producto. Para una nueva toma, use{' '}
            <Link href="/dashboard/inventario" className="text-primary underline underline-offset-2">
              Toma de inventario
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/inventario">Nueva toma</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard/ventas-salidas">Salidas</Link>
          </Button>
        </div>
      </div>

      <InventarioTomasListView
        rows={rows}
        kpis={kpis}
        initialDesde={desdeVal ?? ''}
        initialHasta={hastaVal ?? ''}
      />
    </div>
  )
}
