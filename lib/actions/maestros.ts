'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { createWithSyncedId } from '@/lib/db-sync-sequence'
import { withActionErrors } from '@/lib/action-errors'
import { requireAdmin } from '@/lib/server/auth-guard'
import { isMaquinaSector, normalizeMaquinaSector } from '@/lib/maquina-sectores'

function revMaestro(key: string) {
  revalidatePath(`/dashboard/${key}`)
  revalidatePath('/dashboard')
}

function parseId(id: string): bigint {
  const n = BigInt(id)
  if (n <= BigInt(0)) throw new Error('ID inválido')
  return n
}

function parseIdOpt(id?: string): bigint | undefined {
  if (!id) return undefined
  return parseId(id)
}

// ─── Proveedores ──────────────────────────────────────────────────────────────

export async function deleteProveedor(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.proveedor.delete({ where: { id: parseId(id) } }))
  revMaestro('proveedores')
}

export async function upsertProveedor(data: { id?: string; rut: string; nombre: string }) {
  await requireAdmin()
  const rut = data.rut.trim()
  const nombre = data.nombre.trim()
  if (!rut || !nombre) throw new Error('RUT y nombre requeridos')
  if (data.id) {
    await prisma.proveedor.update({
      where: { id: parseId(data.id) },
      data: { rut, nombre },
    })
  } else {
    await createWithSyncedId('proveedores', () => prisma.proveedor.create({ data: { rut, nombre } }))
  }
  revMaestro('proveedores')
}

// ─── Predios ──────────────────────────────────────────────────────────────────

export async function deletePredio(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.predio.delete({ where: { id: parseId(id) } }))
  revMaestro('predios')
}

export async function upsertPredio(data: {
  id?: string
  proveedorId: string
  regionId: string
  ciudadId: string
  comunaId: string
  nombre: string
  certificacion?: string
  rol: string
}) {
  await requireAdmin()
  const cert = data.certificacion?.trim()
  const row = {
    proveedorId: parseId(data.proveedorId),
    regionId: parseInt(data.regionId, 10),
    ciudadId: parseId(data.ciudadId),
    comunaId: parseId(data.comunaId),
    nombre: data.nombre.trim(),
    certificacion: cert ? cert : null,
    rol: data.rol.trim(),
  }
  if (data.id) {
    await prisma.predio.update({ where: { id: parseId(data.id) }, data: row })
  } else {
    await createWithSyncedId('predios', () => prisma.predio.create({ data: row }))
  }
  revMaestro('predios')
}

// ─── Trozos ───────────────────────────────────────────────────────────────────

export async function deleteTrozo(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.trozo.delete({ where: { id: parseId(id) } }))
  revMaestro('trozos')
}

export async function upsertTrozo(data: {
  id?: string
  nombre: string
  medida: string
  mts3: string
  codSoftland?: string
}) {
  await requireAdmin()
  const mts3 = data.mts3.replace(',', '.')
  const row = {
    nombre: data.nombre.trim(),
    medida: data.medida.trim(),
    mts3,
    codSoftland: data.codSoftland?.trim() || null,
  }
  if (data.id) {
    await prisma.trozo.update({ where: { id: parseId(data.id) }, data: row })
  } else {
    await createWithSyncedId('trozos', () => prisma.trozo.create({ data: row }))
  }
  revMaestro('trozos')
}

// ─── Máquinas ─────────────────────────────────────────────────────────────────

export async function deleteMaquina(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.maquina.delete({ where: { id: parseId(id) } }))
  revMaestro('maquinas')
}

export async function upsertMaquina(data: {
  id?: string
  nombre: string
  sector?: string
  codigo?: string
}) {
  await requireAdmin()
  const sectorRaw = data.sector?.trim() || ''
  let sector: string | null = null
  if (sectorRaw) {
    if (isMaquinaSector(sectorRaw)) {
      sector = sectorRaw
    } else {
      const normalized = normalizeMaquinaSector(sectorRaw)
      if (!normalized) throw new Error('Sector de máquina no válido')
      sector = normalized
    }
  }
  const row = {
    nombre: data.nombre.trim(),
    sector,
    codigo: data.codigo?.trim() || null,
  }
  if (data.id) {
    await prisma.maquina.update({ where: { id: parseId(data.id) }, data: row })
  } else {
    await createWithSyncedId('maquinas', () => prisma.maquina.create({ data: row }))
  }
  revMaestro('maquinas')
}

// ─── Categorías ───────────────────────────────────────────────────────────────

export async function deleteCategoria(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.categoria.delete({ where: { id: parseId(id) } }))
  revMaestro('categorias')
}

export async function upsertCategoria(data: { id?: string; nombre: string }) {
  await requireAdmin()
  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('Nombre requerido')
  if (data.id) {
    await prisma.categoria.update({ where: { id: parseId(data.id) }, data: { nombre } })
  } else {
    await createWithSyncedId('categorias', () => prisma.categoria.create({ data: { nombre } }))
  }
  revMaestro('categorias')
}

// ─── Subcategorías ────────────────────────────────────────────────────────────

export async function deleteSubcategoria(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.subcategoria.delete({ where: { id: parseId(id) } }))
  revMaestro('subcategorias')
}

export async function upsertSubcategoria(data: { id?: string; categoriaId: string; nombre: string }) {
  await requireAdmin()
  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('Nombre requerido')
  const categoriaId = parseId(data.categoriaId)
  if (data.id) {
    await prisma.subcategoria.update({
      where: { id: parseId(data.id) },
      data: { nombre, categoriaId },
    })
  } else {
    await createWithSyncedId('subcategorias', () =>
      prisma.subcategoria.create({ data: { nombre, categoriaId } })
    )
  }
  revMaestro('subcategorias')
}

// ─── Centros de costo ───────────────────────────────────────────────────────

export async function deleteCentroCosto(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.centroCosto.delete({ where: { id: parseId(id) } }))
  revMaestro('centro-costos')
}

export async function upsertCentroCosto(data: {
  id?: string
  codigo: string
  nombre: string
  correlativoInicio?: string
}) {
  await requireAdmin()
  const row = {
    codigo: data.codigo.trim(),
    nombre: data.nombre.trim(),
    correlativoInicio: parseInt(data.correlativoInicio || '1', 10) || 1,
  }
  if (data.id) {
    await prisma.centroCosto.update({ where: { id: parseId(data.id) }, data: row })
  } else {
    await createWithSyncedId('centro_costo', () => prisma.centroCosto.create({ data: row }))
  }
  revMaestro('centro-costos')
}

// ─── Productos ────────────────────────────────────────────────────────────────

export async function deleteProducto(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.producto.delete({ where: { id: parseId(id) } }))
  revMaestro('productos')
}

export async function upsertProducto(data: {
  id?: string
  nombre: string
  medida: string
  mts3: string
  codSoftland?: string
  categoriaId?: string
  subcategoriaId?: string
  centroCostoId?: string
  esDimensionado?: boolean
  piezasPorPaquete?: string
}) {
  await requireAdmin()
  const row = {
    nombre: data.nombre.trim(),
    medida: data.medida.trim(),
    mts3: data.mts3.replace(',', '.'),
    codSoftland: data.codSoftland?.trim() || null,
    categoriaId: parseIdOpt(data.categoriaId) ?? null,
    subcategoriaId: parseIdOpt(data.subcategoriaId) ?? null,
    centroCostoId: parseIdOpt(data.centroCostoId) ?? null,
    esDimensionado: !!data.esDimensionado,
    piezasPorPaquete: data.piezasPorPaquete ? parseInt(data.piezasPorPaquete, 10) : null,
  }
  if (data.id) {
    await prisma.producto.update({ where: { id: parseId(data.id) }, data: row })
  } else {
    await createWithSyncedId('productos', () => prisma.producto.create({ data: row }))
  }
  revMaestro('productos')
}

// ─── Proceso configuraciones ──────────────────────────────────────────────────

export async function deleteProcesoConfiguracion(id: string) {
  await requireAdmin()
  const n = parseInt(id, 10)
  if (Number.isNaN(n) || n <= 0) throw new Error('ID inválido')
  await withActionErrors('delete', () => prisma.procesoConfiguracion.delete({ where: { id: n } }))
  revMaestro('proceso-configuraciones')
}

export async function upsertProcesoConfiguracion(data: {
  id?: string
  proceso: string
  nombre: string
  factorActivo?: boolean
  factorValor?: string
  activo?: boolean
}) {
  await requireAdmin()
  const fv = data.factorValor?.replace(',', '.')
  const row = {
    proceso: data.proceso.trim(),
    nombre: data.nombre.trim(),
    factorActivo: !!data.factorActivo,
    factorValor: fv ?? '0.128',
    activo: data.activo !== false,
  }
  if (data.id) {
    const n = parseInt(data.id, 10)
    if (Number.isNaN(n) || n <= 0) throw new Error('ID inválido')
    await prisma.procesoConfiguracion.update({
      where: { id: n },
      data: { ...row, ...(fv !== undefined ? { factorValor: fv } : {}) },
    })
  } else {
    await createWithSyncedId('proceso_configuraciones', () =>
      prisma.procesoConfiguracion.create({ data: row })
    )
  }
  revMaestro('proceso-configuraciones')
}
