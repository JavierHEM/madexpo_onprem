import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { PRODUCTOS_PAGE_SIZE, productosWhereFromQuery } from '@/lib/server/productos-list'
import { ProductosClient } from './productos-client'

type SearchParams = { page?: string; q?: string }

export default async function ProductosPage({ searchParams }: { searchParams: SearchParams }) {
  const q = (searchParams.q ?? '').trim()
  const where = productosWhereFromQuery(q)

  const [total, categorias, subcategorias, centros] = await Promise.all([
    prisma.producto.count({ where }),
    prisma.categoria.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.subcategoria.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.centroCosto.findMany({ orderBy: { nombre: 'asc' } }),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PRODUCTOS_PAGE_SIZE))
  const pageRaw = parseInt(searchParams.page ?? '1', 10)
  let page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1
  if (page > totalPages) page = totalPages

  const skip = (page - 1) * PRODUCTOS_PAGE_SIZE

  const prods = await prisma.producto.findMany({
    where,
    orderBy: { nombre: 'asc' },
    skip,
    take: PRODUCTOS_PAGE_SIZE,
  })

  const rows = toPlain(prods).map(
    (r: {
      id: string
      nombre: string
      medida: string
      mts3: string
      categoriaId?: string | null
      subcategoriaId?: string | null
      centroCostoId?: string | null
      piezasPorPaquete?: number | null
      codSoftland?: string | null
    }) => ({
      id: String(r.id),
      nombre: r.nombre,
      medida: r.medida,
      mts3: String(r.mts3),
      codSoftland: r.codSoftland ?? null,
      categoriaId: r.categoriaId != null ? String(r.categoriaId) : null,
      subcategoriaId: r.subcategoriaId != null ? String(r.subcategoriaId) : null,
      centroCostoId: r.centroCostoId != null ? String(r.centroCostoId) : null,
      piezasPorPaquete: r.piezasPorPaquete ?? null,
    })
  )

  return (
    <ProductosClient
      rows={rows}
      total={total}
      page={page}
      pageSize={PRODUCTOS_PAGE_SIZE}
      q={q}
      categorias={toPlain(categorias).map((c: { id: string; nombre: string }) => ({
        id: String(c.id),
        nombre: c.nombre,
      }))}
      subcategorias={toPlain(subcategorias).map((s: { id: string; nombre: string; categoriaId: string }) => ({
        id: String(s.id),
        nombre: s.nombre,
        categoriaId: String(s.categoriaId),
      }))}
      centros={toPlain(centros).map((c: { id: string; nombre: string }) => ({
        id: String(c.id),
        nombre: c.nombre,
      }))}
    />
  )
}
