import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProduccionForm } from '../../produccion-form'

export default async function NuevaProduccionPage() {
  const machines = await prisma.maquina.findMany({ orderBy: { nombre: 'asc' } })
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Registro de producción</h1>
      <ProduccionForm
        machines={toPlain(machines).map((m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
          id: String(m.id),
          nombre: m.nombre,
          sector: m.sector ?? null,
          codigo: m.codigo ?? null,
        }))}
      />
    </div>
  )
}
