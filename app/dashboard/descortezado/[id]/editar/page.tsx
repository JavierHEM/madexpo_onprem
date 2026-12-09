import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { filterMaquinasByModulo } from '@/lib/maquina-sectores'
import { DescortezadoForm } from '../../descortezado-form'
import { PageHeader } from '@/components/app'

export default async function EditarDescPage({ params }: { params: { id: string } }) {
  const reg = await prisma.descortezado.findUnique({
    where: { id: BigInt(params.id) },
    include: { detalles: true },
  })
  if (!reg) notFound()

  const [machines, trozos] = await Promise.all([
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
  ])

  const r = toPlain(reg) as unknown as {
    id: string
    fecha: string
    maquinaId: string | null
    m3RechazoOtros: string
    detalles: {
      trozoId: string | null
      cantidad: number
      cantidadRechazo: number
    }[]
  }

  const registro = {
    id: String(r.id),
    fecha: r.fecha,
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    m3RechazoManual: String(r.m3RechazoOtros ?? '0'),
    detalles: r.detalles
      .filter((d) => d.trozoId != null)
      .map((d) => ({
        trozoId: String(d.trozoId),
        cantidad: d.cantidad,
        cantidadRechazo: d.cantidadRechazo,
      })),
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editar descortezado"
        description="Modifique los datos y guarde los cambios."
        back={{
          href: '/dashboard/descortezado',
          label: 'Volver a descortezado',
        }}
      />
      <DescortezadoForm
        machines={filterMaquinasByModulo(
          toPlain(machines).map(
            (m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
              id: String(m.id),
              nombre: m.nombre,
              sector: m.sector ?? null,
              codigo: m.codigo ?? null,
            })
          ),
          'descortezado',
          registro.maquinaId
        )}
        trozos={toPlain(trozos).map((t: { id: string; nombre: string; medida: string; mts3: string }) => ({
          id: String(t.id),
          nombre: t.nombre,
          medida: t.medida,
          mts3: String(t.mts3),
        }))}
        registro={registro}
      />
    </div>
  )
}
