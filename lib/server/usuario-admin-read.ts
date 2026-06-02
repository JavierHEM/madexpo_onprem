import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/** Listado admin con permisos (lectura SQL; no depende del cliente Prisma regenerado). */
export async function listUsuariosForAdmin() {
  const rows = await prisma.$queryRaw<
    Array<{
      id: string
      nombre: string
      rut: string | null
      activo: boolean
      permisos_vistas: string[] | null
      rol_nombre: string | null
    }>
  >(Prisma.sql`
    SELECT u.id, u.nombre, u.rut, u.activo, u.permisos_vistas,
           r.nombre AS rol_nombre
    FROM usuarios u
    LEFT JOIN roles r ON r.id = u.rol_id
    ORDER BY u.nombre ASC
  `)
  return rows.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    rut: r.rut,
    activo: r.activo,
    permisosVistas: r.permisos_vistas ?? [],
    rolNombre: r.rol_nombre,
  }))
}

/** Lectura directa (evita error si `prisma generate` no se ejecutó tras añadir `permisos_vistas`). */
export async function getUsuarioForEdit(id: string) {
  const rows = await prisma.$queryRaw<
    Array<{
      id: string
      nombre: string
      rut: string | null
      activo: boolean
      rol_id: bigint | null
      permisos_vistas: string[] | null
    }>
  >(
    Prisma.sql`
      SELECT id, nombre, rut, activo, rol_id, permisos_vistas
      FROM usuarios
      WHERE id = ${id}::uuid
      LIMIT 1
    `
  )
  const row = rows[0]
  if (!row) return null
  return {
    id: row.id,
    nombre: row.nombre,
    rut: row.rut,
    activo: row.activo,
    rolId: row.rol_id != null ? String(row.rol_id) : null,
    permisosVistas: row.permisos_vistas ?? [],
  }
}

export async function getUsuarioForView(id: string) {
  const rows = await prisma.$queryRaw<
    Array<{
      id: string
      nombre: string
      rut: string | null
      activo: boolean
      permisos_vistas: string[] | null
      rol_nombre: string | null
    }>
  >(
    Prisma.sql`
      SELECT u.id, u.nombre, u.rut, u.activo, u.permisos_vistas,
             r.nombre AS rol_nombre
      FROM usuarios u
      LEFT JOIN roles r ON r.id = u.rol_id
      WHERE u.id = ${id}::uuid
      LIMIT 1
    `
  )
  const row = rows[0]
  if (!row) return null
  return {
    id: row.id,
    nombre: row.nombre,
    rut: row.rut,
    activo: row.activo,
    permisosVistas: row.permisos_vistas ?? [],
    rolNombre: row.rol_nombre,
  }
}
