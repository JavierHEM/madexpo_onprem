import Link from 'next/link'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getSalidasScorecard } from '@/lib/server/salidas-scorecard'
import {
  getSalidasListKpis,
  listSalidaDocumentos,
  salidasListKpisFromRows,
} from '@/lib/server/salidas-list'
import { SalidasListView } from '@/components/ventas-salidas/salidas-list-view'
import { Button } from '@/components/ui/button'

type SearchParams = { desde?: string; hasta?: string }

export default async function VentasSalidasListPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const session = await getServerSession(authOptions)
  const { desde, hasta } = await searchParams
  const desdeVal = desde?.trim() || undefined
  const hastaVal = hasta?.trim() || undefined

  const [rows, globalKpi] = await Promise.all([
    listSalidaDocumentos(desdeVal, hastaVal),
    getSalidasScorecard(),
  ])
  const listKpis =
    desdeVal || hastaVal
      ? await getSalidasListKpis(desdeVal, hastaVal)
      : salidasListKpisFromRows(rows)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Salidas</h1>
          <p className="text-sm text-muted-foreground">
            Registro operativo de salida de paquetes (venta / traslado / muestra). Para consultar stock use{' '}
            <Link href="/dashboard/inventario" className="text-primary underline underline-offset-2">
              Inventario
            </Link>
            . Usuario: <span className="font-medium text-foreground">{session?.user?.rut ?? '—'}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/inventario">Inventario</Link>
          </Button>
          {session?.user?.canEdit ? (
            <Button asChild>
              <Link href="/dashboard/ventas-salidas/nuevo">Nuevo documento</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <SalidasListView
        rows={rows}
        listKpis={listKpis}
        globalKpi={globalKpi}
        initialDesde={desdeVal ?? ''}
        initialHasta={hastaVal ?? ''}
      />
    </div>
  )
}
