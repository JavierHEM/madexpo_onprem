import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProduccionForm } from '../../../produccion-form'
import { PageHeader } from '@/components/app'

export default async function EditarProduccionPage({ params }: { params: { id: string } }) {
  const [reg, machines] = await Promise.all([
    prisma.aserrio.findUnique({
      where: { id: BigInt(params.id) },
      include: { detalles: { include: { producto: true } } },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
  ])
  if (!reg || reg.tipoRegistro === 'consumo') notFound()

  const det = reg.detalles[0]
  const turnoRaw = (reg.turno || '').toLowerCase()
  const turno: 'dia' | 'tarde' = turnoRaw.includes('tarde') || turnoRaw.includes('noche') ? 'tarde' : 'dia'

  const r = toPlain(reg) as unknown as {
    id: string
    fecha: string
    maquinaId: string | null
  }

  const registro = {
    id: String(r.id),
    fecha: r.fecha,
    turno,
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    productoId: det?.productoId != null ? String(det.productoId) : null,
    cantidad: det?.cantidad ?? 0,
    motivo: det?.motivoProduccion ?? null,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editar producción"
        back={{
          href: '/dashboard/aserrio/produccion',
          label: 'Volver a producción',
        }}
      />
      <ProduccionForm
        machines={toPlain(machines).map(
          (m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
            id: String(m.id),
            nombre: m.nombre,
            sector: m.sector ?? null,
            codigo: m.codigo ?? null,
          })
        )}
        registro={registro}
      />
    </div>
  )
}
