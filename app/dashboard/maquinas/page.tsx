import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { MaquinasClient } from './maquinas-client'

export default async function MaquinasPage() {
  const rows = await prisma.maquina.findMany({ orderBy: { nombre: 'asc' } })
  const plain = toPlain(rows).map((r: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
    id: String(r.id),
    nombre: r.nombre,
    sector: r.sector ?? null,
    codigo: r.codigo ?? null,
  }))
  return <MaquinasClient initial={plain} />
}
