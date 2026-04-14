import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { InventarioSectoresClient } from './inventario-sectores-client'

export default async function InventarioSectoresMaestroPage() {
  const rows = await prisma.inventarioSector.findMany({
    orderBy: { nombre: 'asc' },
    include: {
      subsectores: { orderBy: { nombre: 'asc' } },
    },
  })
  const plain = toPlain(rows).map(
    (r: {
      id: string
      nombre: string
      activo: boolean
      subsectores: { id: string; nombre: string; activo: boolean }[]
    }) => ({
      id: String(r.id),
      nombre: r.nombre,
      activo: r.activo,
      subsectores: r.subsectores.map((s) => ({
        id: String(s.id),
        nombre: s.nombre,
        activo: s.activo,
      })),
    })
  )
  return <InventarioSectoresClient initial={plain} />
}
