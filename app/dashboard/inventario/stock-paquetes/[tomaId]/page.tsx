import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/app'
import { fmtFecha } from '@/lib/formato'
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
      <PageHeader
        title={`Inventario ${fmtFecha(toma.fechaInventario)}`}
        description={`#${toma.id} · ${toma.sectorNombre} · ${toma.subsectorNombre} · ${toma.responsableNombre}`}
        back={{ href: '/dashboard/inventario/stock-paquetes', label: 'Volver al listado' }}
      />

      <InventarioTomaDetalleClient toma={toma} editHref={`${basePath}/editar`} />
    </div>
  )
}
