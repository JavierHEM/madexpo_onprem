import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Button } from '@/components/ui/button'
import { InventarioTomaClient } from './inventario-toma-client'

type Params = { sectorId: string; subsectorId: string }

export default async function InventarioTomaPage({ params }: { params: Promise<Params> }) {
  const { sectorId, subsectorId } = await params
  let sectorPk: bigint
  let subPk: bigint
  try {
    sectorPk = BigInt(sectorId)
    subPk = BigInt(subsectorId)
  } catch {
    notFound()
  }

  const [sub, session] = await Promise.all([
    prisma.inventarioSubsector.findUnique({
      where: { id: subPk },
      include: { sector: true },
    }),
    getServerSession(authOptions),
  ])

  if (!sub || !sub.sector || sub.sectorId !== sectorPk || !sub.activo || !sub.sector.activo) {
    notFound()
  }

  let nombreUsuario = session?.user?.name?.trim() || ''
  if (session?.user?.id) {
    const usuario = await prisma.usuario.findUnique({
      where: { id: session.user.id },
      select: { nombre: true, email: true },
    })
    if (usuario?.nombre?.trim()) nombreUsuario = usuario.nombre.trim()
    else if (!nombreUsuario && usuario?.email?.trim()) nombreUsuario = usuario.email.trim()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href="/dashboard/inventario" className="hover:text-foreground">
              Inventario
            </Link>
            <span>/</span>
            <span className="text-foreground">{sub.sector.nombre}</span>
            <span>/</span>
            <span className="font-medium text-foreground">{sub.nombre}</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Toma de inventario</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Escanee códigos QR o agregue líneas manuales. Al guardar se consolida por producto (suma de piezas).
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/inventario">Volver</Link>
        </Button>
      </div>

      <InventarioTomaClient
        sectorId={String(sub.sector.id)}
        subsectorId={String(sub.id)}
        responsableNombre={nombreUsuario}
      />
    </div>
  )
}
