import Link from 'next/link'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { Button } from '@/components/ui/button'
import { InventarioHomeClient, type SectorHome } from './inventario-home-client'

export default async function InventarioPage() {
  const session = await getServerSession(authOptions)
  const canVerHistorial = session?.user?.canAccessVerInventario ?? false

  const rows = await prisma.inventarioSector.findMany({
    where: { activo: true },
    orderBy: { nombre: 'asc' },
    include: {
      subsectores: {
        where: { activo: true },
        orderBy: { nombre: 'asc' },
      },
    },
  })

  const sectors: SectorHome[] = toPlain(rows).map(
    (r: {
      id: string
      nombre: string
      subsectores: { id: string; nombre: string }[]
    }) => ({
      id: String(r.id),
      nombre: r.nombre,
      subsectores: r.subsectores.map((s) => ({ id: String(s.id), nombre: s.nombre })),
    })
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventario</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Toma de inventario por ubicación (sector y subsector). Las cantidades se registran en{' '}
            <strong className="text-foreground">piezas</strong> (el QR refleja las piezas reales del paquete).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canVerHistorial ? (
            <Button variant="outline" asChild>
              <Link href="/dashboard/inventario/stock-paquetes">Ver Inventarios</Link>
            </Button>
          ) : null}
          <Button variant="outline" asChild>
            <Link href="/dashboard/ventas-salidas">Salidas</Link>
          </Button>
        </div>
      </div>

      <InventarioHomeClient sectors={sectors} canEdit={session?.user?.canEdit ?? false} />
    </div>
  )
}
