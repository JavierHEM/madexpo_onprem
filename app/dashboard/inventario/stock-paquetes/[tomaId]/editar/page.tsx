import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { fmtFecha } from '@/lib/formato'
import { mapDbLineasToUi } from '@/lib/inventario-tomas-map'
import { getInventarioTomaById } from '@/lib/server/inventario-tomas-list'
import { PageHeader } from '@/components/app'
import { InventarioTomaClient } from '@/app/dashboard/inventario/toma/[sectorId]/[subsectorId]/inventario-toma-client'

type Params = { tomaId: string }

export default async function InventarioTomaEditarPage({ params }: { params: Promise<Params> }) {
  const { tomaId } = await params
  let id: bigint
  try {
    id = BigInt(tomaId)
  } catch {
    notFound()
  }

  const [raw, session] = await Promise.all([
    getInventarioTomaById(id),
    getServerSession(authOptions),
  ])
  if (!raw) notFound()

  let nombreUsuario = raw.responsableNombre
  if (session?.user?.id) {
    const usuario = await prisma.usuario.findUnique({
      where: { id: session.user.id },
      select: { nombre: true, email: true },
    })
    if (usuario?.nombre?.trim()) nombreUsuario = usuario.nombre.trim()
    else if (usuario?.email?.trim()) nombreUsuario = usuario.email.trim()
  }

  const fechaStr = raw.fechaInventario.toISOString().slice(0, 10)

  const initialLineas = mapDbLineasToUi(raw.lineas)
  const detailPath = `/dashboard/inventario/stock-paquetes/${tomaId}`

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Editar inventario ${fmtFecha(fechaStr)}`}
        description={`#${tomaId} · ${raw.sector.nombre} · ${raw.subsector.nombre}`}
        back={{ href: detailPath, label: 'Cancelar' }}
      />

      <InventarioTomaClient
        sectorId={String(raw.sectorId)}
        subsectorId={String(raw.subsectorId)}
        responsableNombre={nombreUsuario}
        editTomaId={tomaId}
        initialFecha={fechaStr}
        initialLineas={initialLineas}
        successHref={detailPath}
      />
    </div>
  )
}
