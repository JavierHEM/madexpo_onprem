import Link from 'next/link'
import { PageHeader } from '@/components/app'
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
      <PageHeader
        title="Ver inventarios"
        description={
          <>
            Historial de tomas de inventario por sector y subsector. Cada registro incluye líneas de detalle (QR o
            manual) y un consolidado por producto. Para una nueva toma, use{' '}
            <Link href="/dashboard/inventario" className="text-primary underline underline-offset-2">
              Toma de inventario
            </Link>
            .
          </>
        }
        back={{ href: '/dashboard/inventario', label: 'Volver a inventario' }}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/dashboard/inventario">Nueva toma</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/ventas-salidas">Salidas</Link>
            </Button>
          </>
        }
      />

      <InventarioTomasListView
        rows={rows}
        kpis={kpis}
        initialDesde={desdeVal ?? ''}
        initialHasta={hastaVal ?? ''}
      />
    </div>
  )
}
