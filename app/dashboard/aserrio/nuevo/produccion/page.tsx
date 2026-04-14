import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProduccionForm } from '../../produccion-form'

export default async function NuevaProduccionPage() {
  const [machines, productos] = await Promise.all([
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.producto.findMany({
      orderBy: { nombre: 'asc' },
      include: { subcategoria: true },
    }),
  ])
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
        productos={toPlain(productos).map(
          (p: {
            id: string
            nombre: string
            mts3: string
            piezasPorPaquete?: number | null
            subcategoria: { nombre: string } | null
          }) => ({
            id: String(p.id),
            nombre: p.nombre,
            mts3: String(p.mts3),
            piezasPorPaquete: p.piezasPorPaquete ?? null,
            subcategoriaNombre: p.subcategoria?.nombre ?? null,
          })
        )}
      />
    </div>
  )
}
