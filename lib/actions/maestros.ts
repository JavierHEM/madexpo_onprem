'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

function rev() {
  revalidatePath('/dashboard', 'layout')
}

export async function deleteProveedor(id: string) {
  await prisma.proveedor.delete({ where: { id: BigInt(id) } })
  rev()
}

export async function upsertProveedor(data: { id?: string; rut: string; nombre: string }) {
  const rut = data.rut.trim()
  const nombre = data.nombre.trim()
  if (!rut || !nombre) throw new Error('RUT y nombre requeridos')
  if (data.id) {
    await prisma.proveedor.update({
      where: { id: BigInt(data.id) },
      data: { rut, nombre },
    })
  } else {
    await prisma.proveedor.create({ data: { rut, nombre } })
  }
  rev()
}

export async function deletePredio(id: string) {
  await prisma.predio.delete({ where: { id: BigInt(id) } })
  rev()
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
  const cert = data.certificacion?.trim()
  const row = {
    proveedorId: BigInt(data.proveedorId),
    regionId: parseInt(data.regionId, 10),
    ciudadId: BigInt(data.ciudadId),
    comunaId: BigInt(data.comunaId),
    nombre: data.nombre.trim(),
    certificacion: cert ? cert : null,
    rol: data.rol.trim(),
  }
  if (data.id) {
    await prisma.predio.update({ where: { id: BigInt(data.id) }, data: row })
  } else {
    await prisma.predio.create({ data: row })
  }
  rev()
}

export async function deleteTrozo(id: string) {
  await prisma.trozo.delete({ where: { id: BigInt(id) } })
  rev()
}

export async function upsertTrozo(data: {
  id?: string
  nombre: string
  medida: string
  mts3: string
  codSoftland?: string
}) {
  const mts3 = data.mts3.replace(',', '.')
  const row = {
    nombre: data.nombre.trim(),
    medida: data.medida.trim(),
    mts3,
    codSoftland: data.codSoftland?.trim() || null,
  }
  if (data.id) {
    await prisma.trozo.update({ where: { id: BigInt(data.id) }, data: row })
  } else {
    await prisma.trozo.create({ data: row })
  }
  rev()
}

export async function deleteMaquina(id: string) {
  await prisma.maquina.delete({ where: { id: BigInt(id) } })
  rev()
}

export async function upsertMaquina(data: {
  id?: string
  nombre: string
  sector?: string
  codigo?: string
}) {
  const row = {
    nombre: data.nombre.trim(),
    sector: data.sector?.trim() || null,
    codigo: data.codigo?.trim() || null,
  }
  if (data.id) {
    await prisma.maquina.update({ where: { id: BigInt(data.id) }, data: row })
  } else {
    await prisma.maquina.create({ data: row })
  }
  rev()
}

export async function deleteCategoria(id: string) {
  await prisma.categoria.delete({ where: { id: BigInt(id) } })
  rev()
}

export async function upsertCategoria(data: { id?: string; nombre: string }) {
  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('Nombre requerido')
  if (data.id) {
    await prisma.categoria.update({ where: { id: BigInt(data.id) }, data: { nombre } })
  } else {
    await prisma.categoria.create({ data: { nombre } })
  }
  rev()
}

export async function deleteSubcategoria(id: string) {
  await prisma.subcategoria.delete({ where: { id: BigInt(id) } })
  rev()
}

export async function upsertSubcategoria(data: { id?: string; categoriaId: string; nombre: string }) {
  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('Nombre requerido')
  const categoriaId = BigInt(data.categoriaId)
  if (data.id) {
    await prisma.subcategoria.update({
      where: { id: BigInt(data.id) },
      data: { nombre, categoriaId },
    })
  } else {
    await prisma.subcategoria.create({ data: { nombre, categoriaId } })
  }
  rev()
}

export async function deleteCentroCosto(id: string) {
  await prisma.centroCosto.delete({ where: { id: BigInt(id) } })
  rev()
}

export async function upsertCentroCosto(data: {
  id?: string
  codigo: string
  nombre: string
  correlativoInicio?: string
}) {
  const row = {
    codigo: data.codigo.trim(),
    nombre: data.nombre.trim(),
    correlativoInicio: parseInt(data.correlativoInicio || '1', 10) || 1,
  }
  if (data.id) {
    await prisma.centroCosto.update({ where: { id: BigInt(data.id) }, data: row })
  } else {
    await prisma.centroCosto.create({ data: row })
  }
  rev()
}

export async function deleteProducto(id: string) {
  await prisma.producto.delete({ where: { id: BigInt(id) } })
  rev()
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
  const row = {
    nombre: data.nombre.trim(),
    medida: data.medida.trim(),
    mts3: data.mts3.replace(',', '.'),
    codSoftland: data.codSoftland?.trim() || null,
    categoriaId: data.categoriaId ? BigInt(data.categoriaId) : null,
    subcategoriaId: data.subcategoriaId ? BigInt(data.subcategoriaId) : null,
    centroCostoId: data.centroCostoId ? BigInt(data.centroCostoId) : null,
    esDimensionado: !!data.esDimensionado,
    piezasPorPaquete: data.piezasPorPaquete ? parseInt(data.piezasPorPaquete, 10) : null,
  }
  if (data.id) {
    await prisma.producto.update({ where: { id: BigInt(data.id) }, data: row })
  } else {
    await prisma.producto.create({ data: row })
  }
  rev()
}

export async function upsertProcesoConfiguracion(data: {
  id?: string
  proceso: string
  nombre: string
  factorActivo?: boolean
  factorValor?: string
  activo?: boolean
}) {
  const fv = data.factorValor?.replace(',', '.')
  if (data.id) {
    await prisma.procesoConfiguracion.update({
      where: { id: parseInt(data.id, 10) },
      data: {
        proceso: data.proceso.trim(),
        nombre: data.nombre.trim(),
        factorActivo: !!data.factorActivo,
        ...(fv !== undefined ? { factorValor: fv } : {}),
        activo: data.activo !== false,
      },
    })
  } else {
    await prisma.procesoConfiguracion.create({
      data: {
        proceso: data.proceso.trim(),
        nombre: data.nombre.trim(),
        factorActivo: !!data.factorActivo,
        factorValor: fv ?? '0.128',
        activo: data.activo !== false,
      },
    })
  }
  rev()
}

export async function deleteProcesoConfiguracion(id: string) {
  await prisma.procesoConfiguracion.delete({ where: { id: parseInt(id, 10) } })
  rev()
}
