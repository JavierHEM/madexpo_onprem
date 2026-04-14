import type { Prisma } from '@prisma/client'

export const PRODUCTOS_PAGE_SIZE = 25

/** Filtro por texto (nombre, medida, código Softland). */
export function productosWhereFromQuery(q: string): Prisma.ProductoWhereInput {
  const t = q.trim()
  if (!t) return {}
  return {
    OR: [
      { nombre: { contains: t, mode: 'insensitive' } },
      { medida: { contains: t, mode: 'insensitive' } },
      { codSoftland: { contains: t, mode: 'insensitive' } },
    ],
  }
}
