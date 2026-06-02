import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { formatDateCL } from '@/lib/date'
import { mapInventarioTomaDetalle } from '@/lib/inventario-tomas-map'
import { getInventarioTomaById } from '@/lib/server/inventario-tomas-list'
import { InventarioTomaDetalleClient } from '../inventario-toma-detalle-client'

type Params = { tomaId: string }

export default async function InventarioTomaDetallePage({ params }: { params: Promise<Params> }) {
  const { tomaId } = await params
  let id: bigint
  try {
    id = BigInt(tomaId)
  } catch {
    notFound()
  }

  const raw = await getInventarioTomaById(id)
  if (!raw) notFound()

  const toma = mapInventarioTomaDetalle(raw)
  const basePath = `/dashboard/inventario/stock-paquetes/${toma.id}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href="/dashboard/inventario" className="hover:text-foreground">
              Inventario
            </Link>
            <span>/</span>
            <Link href="/dashboard/inventario/stock-paquetes" className="hover:text-foreground">
              Ver inventarios
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground">#{toma.id}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Inventario {formatDateCL(toma.fechaInventario)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {toma.sectorNombre} · {toma.subsectorNombre} · {toma.responsableNombre}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/inventario/stock-paquetes">Volver al listado</Link>
        </Button>
      </div>

      <InventarioTomaDetalleClient toma={toma} editHref={`${basePath}/editar`} />
    </div>
  )
}
