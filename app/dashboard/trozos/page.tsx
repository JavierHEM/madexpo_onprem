import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { TrozosClient } from './trozos-client'

export default async function TrozosPage() {
  const rows = await prisma.trozo.findMany({ orderBy: { medida: 'asc' } })
  const plain = toPlain(rows).map((r: { id: string; nombre: string; medida: string; mts3: string; codSoftland?: string | null }) => ({
    id: String(r.id),
    nombre: r.nombre,
    medida: r.medida,
    mts3: String(r.mts3),
    codSoftland: r.codSoftland ?? null,
  }))
  return <TrozosClient initial={plain} />
}
