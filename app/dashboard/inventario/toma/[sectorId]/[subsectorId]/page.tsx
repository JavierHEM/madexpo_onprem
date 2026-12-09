import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/app'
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
      <PageHeader
        title="Toma de inventario"
        description={`${sub.sector.nombre} / ${sub.nombre}. Escanee códigos QR o agregue líneas manuales. Al guardar se consolida por producto (suma de piezas).`}
        back={{ href: '/dashboard/inventario', label: 'Volver a inventario' }}
      />

      <InventarioTomaClient
        sectorId={String(sub.sector.id)}
        subsectorId={String(sub.id)}
        responsableNombre={nombreUsuario}
      />
    </div>
  )
}
