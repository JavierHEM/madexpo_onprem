import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { formatDateCL } from '@/lib/date'
import { mapDbLineasToUi } from '@/lib/inventario-tomas-map'
import { getInventarioTomaById } from '@/lib/server/inventario-tomas-list'
import { Button } from '@/components/ui/button'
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href="/dashboard/inventario/stock-paquetes" className="hover:text-foreground">
              Ver inventarios
            </Link>
            <span>/</span>
            <Link href={detailPath} className="hover:text-foreground">
              #{tomaId}
            </Link>
            <span>/</span>
            <span className="font-medium text-foreground">Editar</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Editar inventario {formatDateCL(fechaStr)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {raw.sector.nombre} · {raw.subsector.nombre}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={detailPath}>Cancelar</Link>
        </Button>
      </div>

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
