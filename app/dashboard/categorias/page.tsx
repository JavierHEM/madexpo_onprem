import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { CategoriasClient } from './categorias-client'

export default async function CategoriasPage() {
  const rows = await prisma.categoria.findMany({
    orderBy: { nombre: 'asc' },
    include: {
      subcategorias: { orderBy: { nombre: 'asc' } },
    },
  })
  const plain = toPlain(rows).map(
    (r: {
      id: string
      nombre: string
      subcategorias: { id: string; nombre: string }[]
    }) => ({
      id: String(r.id),
      nombre: r.nombre,
      subcategorias: r.subcategorias.map((s) => ({
        id: String(s.id),
        nombre: s.nombre,
      })),
    })
  )
  return <CategoriasClient initial={plain} />
}
