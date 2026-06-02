import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import {
  VentaSalidaDocumento,
  type DocVM,
  type LineaVM,
} from '@/components/ventas-salidas/venta-salida-documento'
function lineaToVm(l: {
  id: bigint
  origenPaquete: string
  aserrioPaquete: { codigoQr: string; etiqueta: string } | null
  reaserrioPaquete: { codigoQr: string; etiqueta: string } | null
  remanufacturaPaquete: { codigoQr: string; etiqueta: string } | null
}): LineaVM {
  const p = l.aserrioPaquete ?? l.reaserrioPaquete ?? l.remanufacturaPaquete
  return {
    id: l.id.toString(),
    origenPaquete: l.origenPaquete,
    codigoQr: p?.codigoQr ?? '—',
    etiqueta: p?.etiqueta ?? '—',
  }
}

export default async function VentaSalidaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let docId: bigint
  try {
    docId = BigInt(id)
  } catch {
    notFound()
  }

  const session = await getServerSession(authOptions)
  const doc = await prisma.salidaDocumento.findUnique({
    where: { id: docId },
    include: {
      lineas: {
        include: {
          aserrioPaquete: { select: { codigoQr: true, etiqueta: true } },
          reaserrioPaquete: { select: { codigoQr: true, etiqueta: true } },
          remanufacturaPaquete: { select: { codigoQr: true, etiqueta: true } },
        },
        orderBy: { id: 'asc' },
      },
    },
  })

  if (!doc) notFound()

  const initial: DocVM = {
    id: doc.id.toString(),
    numeroDocumento: doc.numeroDocumento,
    fechaHora: doc.fechaHora.toISOString(),
    cliente: doc.cliente,
    tipoSalida: doc.tipoSalida,
    numeroGuia: doc.numeroGuia,
    patenteVehiculo: doc.patenteVehiculo,
    chofer: doc.chofer,
    observaciones: doc.observaciones,
    estado: doc.estado,
    lineas: doc.lineas.map((ln) => lineaToVm(ln)),
  }

  return (
    <VentaSalidaDocumento
      initial={initial}
      isAdmin={session?.user?.isAdmin ?? false}
      canEdit={session?.user?.canEdit ?? false}
    />
  )
}
