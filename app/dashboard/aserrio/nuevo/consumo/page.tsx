import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ConsumoForm } from '../../consumo-form'
import { PageHeader } from '@/components/app'

export default async function NuevoConsumoPage() {
  const trozos = await prisma.trozo.findMany({ orderBy: { medida: 'asc' } })
  return (
    <div className="space-y-6">
      <PageHeader
        title="Registro de consumo"
        back={{ href: '/dashboard/aserrio/consumo', label: 'Volver a consumo' }}
      />
      <ConsumoForm
        trozos={toPlain(trozos).map((t: { id: string; medida: string; mts3: string }) => ({
          id: String(t.id),
          medida: t.medida,
          mts3: String(t.mts3),
        }))}
      />
    </div>
  )
}
