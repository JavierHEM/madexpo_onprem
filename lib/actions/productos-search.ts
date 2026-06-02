'use server'

import { prisma } from '@/lib/prisma'
import { productosWhereFromQuery } from '@/lib/server/productos-list'
import { requireAuth } from '@/lib/server/auth-guard'
import type { ProductoSelectOption } from '@/lib/producto-select-types'

const SEARCH_LIMIT = 50

const productoSelectInclude = {
  subcategoria: { select: { nombre: true } },
} as const

function mapProducto(p: {
  id: bigint
  nombre: string
  medida: string
  mts3: { toString(): string }
  codSoftland: string | null
  piezasPorPaquete: number | null
  subcategoria: { nombre: string } | null
}): ProductoSelectOption {
  return {
    id: p.id.toString(),
    nombre: p.nombre,
    medida: p.medida,
    mts3: p.mts3.toString(),
    codSoftland: p.codSoftland,
    piezasPorPaquete: p.piezasPorPaquete,
    subcategoriaNombre: p.subcategoria?.nombre ?? null,
  }
}

/** Búsqueda por nombre, medida o código Softland (no carga los 1000+ productos en el cliente). */
export async function searchProductosForSelect(query: string): Promise<ProductoSelectOption[]> {
  await requireAuth()
  const q = query.trim()
  if (q.length < 2) return []

  const rows = await prisma.producto.findMany({
    where: productosWhereFromQuery(q),
    orderBy: { nombre: 'asc' },
    take: SEARCH_LIMIT,
    include: productoSelectInclude,
  })
  return rows.map(mapProducto)
}

/** Carga un producto por id (edición de registros o valor inicial del selector). */
export async function getProductoForSelect(id: string): Promise<ProductoSelectOption | null> {
  await requireAuth()
  if (!id.trim()) return null
  let pk: bigint
  try {
    pk = BigInt(id)
  } catch {
    return null
  }
  const row = await prisma.producto.findUnique({
    where: { id: pk },
    include: productoSelectInclude,
  })
  return row ? mapProducto(row) : null
}
