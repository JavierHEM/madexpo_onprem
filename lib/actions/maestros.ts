'use server'

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { createWithSyncedId } from '@/lib/db-sync-sequence'
import { withActionErrors } from '@/lib/action-errors'
import { requireAdmin } from '@/lib/server/auth-guard'
import { parseId as parseIdV, parseIdInt, zodMessage } from '@/lib/validation'
import { isMaquinaSector, normalizeMaquinaSector } from '@/lib/maquina-sectores'

function revMaestro(key: string) {
  revalidatePath(`/dashboard/${key}`)
  revalidatePath('/dashboard')
}

function parseId(id: string): bigint {
  return parseIdV(id, 'ID')
}

function parseIdOpt(id?: string): bigint | undefined {
  if (!id) return undefined
  return parseId(id)
}

function parseIntId(id: string): number {
  return parseIdInt(id, 'ID')
}

// ─── Validación de entrada (esquemas mínimos; no alteran reglas de negocio) ───

const txt = (max = 200) => z.string().max(max, 'Texto demasiado largo')
const idOptStr = z.string().regex(/^\d+$/, 'ID inválido').max(19, 'ID inválido').optional()
const idReqStr = z.string().regex(/^\d+$/, 'ID inválido').max(19, 'ID inválido')
const decimalStr = z
  .string()
  .max(30, 'Número demasiado largo')
  .refine((v) => /^\d+([.,]\d+)?$/.test(v.trim()), 'Número no válido')

function check<T>(schema: z.ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data)
  if (!r.success) throw new Error(zodMessage(r.error))
  return r.data
}

const proveedorSchema = z.object({
  id: idOptStr,
  rut: txt(20),
  nombre: txt(200),
  precioM3Jas: z.number().optional(),
})
const predioSchema = z.object({
  id: idOptStr,
  proveedorId: idReqStr,
  regionId: z.string().regex(/^\d+$/, 'Región inválida').max(9, 'Región inválida'),
  ciudadId: idReqStr,
  comunaId: idReqStr,
  nombre: txt(200),
  certificacion: txt(200).optional(),
  rol: txt(100),
})
const trozoSchema = z.object({
  id: idOptStr,
  nombre: txt(),
  medida: txt(),
  mts3: decimalStr,
  codSoftland: txt(60).optional(),
})
const maquinaSchema = z.object({
  id: idOptStr,
  nombre: txt(),
  sector: txt(60).optional(),
  codigo: txt(60).optional(),
})
const categoriaSchema = z.object({ id: idOptStr, nombre: txt() })
const subcategoriaSchema = z.object({ id: idOptStr, categoriaId: idReqStr, nombre: txt() })
const centroCostoSchema = z.object({
  id: idOptStr,
  codigo: txt(60),
  nombre: txt(),
  correlativoInicio: z.string().regex(/^\d{0,9}$/, 'Correlativo inválido').optional(),
})
const productoSchema = z.object({
  id: idOptStr,
  nombre: txt(),
  medida: txt(),
  mts3: decimalStr,
  codSoftland: txt(60).optional(),
  categoriaId: idOptStr,
  subcategoriaId: idOptStr,
  centroCostoId: idOptStr,
  esDimensionado: z.boolean().optional(),
  piezasPorPaquete: z.string().regex(/^\d{0,9}$/, 'Piezas por paquete inválido').optional(),
})
const procesoConfigSchema = z.object({
  id: idOptStr,
  proceso: txt(50),
  nombre: txt(100),
  factorActivo: z.boolean().optional(),
  factorValor: decimalStr.optional(),
  activo: z.boolean().optional(),
})

// ─── Proveedores ──────────────────────────────────────────────────────────────

export async function deleteProveedor(id: string) {
  await requireAdmin()
  await withActionErrors('delete', () => prisma.proveedor.delete({ where: { id: parseId(id) } }))
  revMaestro('proveedores')
}

export async function upsertProveedor(data: {
  id?: string
  rut: string
  nombre: string
  precioM3Jas?: number
}) {
  await requireAdmin()
  data = check(proveedorSchema, data)
  const rut = data.rut.trim()
  const nombre = data.nombre.trim()
  if (!rut || !nombre) throw new Error('RUT y nombre requeridos')
  const precio = z
    .number()
    .finite()
    .min(0, 'El precio pactado no puede ser negativo')
    .safeParse(data.precioM3Jas ?? 0)
  if (!precio.success) {
    throw new Error(precio.error.issues[0]?.message ?? 'Precio pactado inválido')
  }
  if (data.id) {
    const proveedorId = parseId(data.id)
    await prisma.proveedor.update({
      where: { id: proveedorId },
      data: { rut, nombre },
    })
    const ultimo = await prisma.precioPactado.findFirst({
      where: { proveedorId },
      orderBy: { createdAt: 'desc' },
      select: { precioM3Jas: true },
    })
    if (!ultimo || Math.round(Number(ultimo.precioM3Jas)) !== Math.round(precio.data)) {
      await prisma.precioPactado.create({
        data: { proveedorId, precioM3Jas: precio.data },
      })
    }
  } else {
    const proveedor = await createWithSyncedId('proveedores', () =>
      prisma.proveedor.create({ data: { rut, nombre } })
    )
    await prisma.precioPactado.create({
      data: { proveedorId: proveedor.id, precioM3Jas: precio.data },
    })
  }
  revMaestro('proveedores')
  revalidatePath('/dashboard/reportes/recepcion/valorizado')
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
  data = check(predioSchema, data)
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
  data = check(trozoSchema, data)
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
  data = check(maquinaSchema, data)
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
  data = check(categoriaSchema, data)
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
  data = check(subcategoriaSchema, data)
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
  data = check(centroCostoSchema, data)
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
  data = check(productoSchema, data)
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
  const n = parseIntId(id)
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
  data = check(procesoConfigSchema, data)
  const fv = data.factorValor?.replace(',', '.')
  const row = {
    proceso: data.proceso.trim(),
    nombre: data.nombre.trim(),
    factorActivo: !!data.factorActivo,
    factorValor: fv ?? '0.128',
    activo: data.activo !== false,
  }
  if (data.id) {
    const n = parseIntId(data.id)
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
