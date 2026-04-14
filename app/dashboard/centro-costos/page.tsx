import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { CentrosClient } from './centros-client'

export default async function CentrosPage() {
  const rows = await prisma.centroCosto.findMany({ orderBy: { nombre: 'asc' } })
  const plain = toPlain(rows).map(
    (r: { id: string; codigo: string; nombre: string; correlativoInicio: number }) => ({
      id: String(r.id),
      codigo: r.codigo,
      nombre: r.nombre,
      correlativoInicio: r.correlativoInicio,
    })
  )
  return <CentrosClient initial={plain} />
}
