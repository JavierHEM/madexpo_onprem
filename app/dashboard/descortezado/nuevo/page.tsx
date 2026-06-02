import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { filterMaquinasByModulo } from '@/lib/maquina-sectores'
import { DescortezadoForm } from '../descortezado-form'

export default async function NuevoDescortezadoPage() {
  const [machines, trozos] = await Promise.all([
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
  ])
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Nuevo Registro de Descortezado</h1>
        <p className="mt-1 text-muted-foreground">
          Complete el formulario para registrar la producción de descortezado.
        </p>
      </header>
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
          'descortezado'
        )}
        trozos={toPlain(trozos).map((t: { id: string; nombre: string; medida: string; mts3: string }) => ({
          id: String(t.id),
          nombre: t.nombre,
          medida: t.medida,
          mts3: String(t.mts3),
        }))}
      />
    </div>
  )
}
