import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProcesoClient } from './proceso-client'

export default async function ProcesoConfigPage() {
  const rows = await prisma.procesoConfiguracion.findMany({ orderBy: { proceso: 'asc' } })
  const plain = toPlain(rows).map(
    (r: { id: number; proceso: string; nombre: string; factorActivo: boolean; factorValor: string; activo: boolean }) => ({
      id: String(r.id),
      proceso: r.proceso,
      nombre: r.nombre,
      factorActivo: r.factorActivo,
      factorValor: String(r.factorValor),
      activo: r.activo,
    })
  )
  return <ProcesoClient initial={plain} />
}
