import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProduccionForm } from '../../produccion-form'
import { PageHeader } from '@/components/app'

export default async function NuevaProduccionPage() {
  const machines = await prisma.maquina.findMany({
    orderBy: { nombre: 'asc' },
  })
  return (
    <div className="space-y-6">
      <PageHeader
        title="Registro de producción"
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
      />
    </div>
  )
}
