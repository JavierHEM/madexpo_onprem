'use server'

import { revalidatePath } from 'next/cache'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/server/auth-guard'
import { ALL_PERMISSION_IDS } from '@/lib/permissions'
import { normalizeRut, validateRut } from '@/lib/rut'
import { parseIdOpt, zodMessage } from '@/lib/validation'

const uuidSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'ID de usuario inválido')

const usuarioBaseSchema = z.object({
  nombre: z.string().max(120, 'El nombre es demasiado largo'),
  rut: z.string().max(20, 'RUT inválido'),
  activo: z.boolean(),
  rolId: z.string().nullable(),
  permisosVistas: z.array(z.string().max(100)).max(200),
})

const createSchema = usuarioBaseSchema.extend({ password: z.string().max(200, 'Contraseña demasiado larga') })
const updateSchema = usuarioBaseSchema.extend({
  id: uuidSchema,
  password: z.string().max(200, 'Contraseña demasiado larga').optional(),
})

function sanitizePermisos(ids: string[]): string[] {
  const valid = new Set(ALL_PERMISSION_IDS)
  return Array.from(new Set(ids.filter((id) => valid.has(id))))
}

async function setPermisosVistas(userId: string, permisos: string[]) {
  if (permisos.length === 0) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE usuarios SET permisos_vistas = ARRAY[]::text[] WHERE id = ${userId}::uuid
    `)
  } else {
    const elems = permisos.map((p) => Prisma.sql`${p}`)
    await prisma.$executeRaw(Prisma.sql`
      UPDATE usuarios
      SET permisos_vistas = ARRAY[${Prisma.join(elems)}]::text[]
      WHERE id = ${userId}::uuid
    `)
  }
}

export async function createUsuarioAdmin(data: {
  nombre: string
  rut: string
  activo: boolean
  rolId: string | null
  permisosVistas: string[]
  password: string
}): Promise<{ id: string }> {
  await requireAdmin()
  const parsed = createSchema.safeParse(data)
  if (!parsed.success) throw new Error(zodMessage(parsed.error))
  data = parsed.data

  const nombre = data.nombre.trim()
  if (!nombre) throw new Error('El nombre es obligatorio')

  const rut = normalizeRut(data.rut.trim())
  if (!validateRut(rut)) throw new Error('RUT inválido')

  const pw = data.password.trim()
  if (pw.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres')

  const existing = await prisma.usuario.findUnique({ where: { rut }, select: { id: true } })
  if (existing) throw new Error('Ya existe un usuario con ese RUT')

  const permisos = sanitizePermisos(data.permisosVistas)
  const passwordHash = await bcrypt.hash(pw, 12)

  const created = await prisma.usuario.create({
    data: {
      nombre,
      rut,
      activo: data.activo,
      rolId: parseIdOpt(data.rolId, 'Rol'),
      passwordHash,
    },
    select: { id: true },
  })

  await setPermisosVistas(created.id, permisos)

  revalidatePath('/dashboard/usuarios')
  return { id: created.id }
}

export async function updateUsuarioAdmin(data: {
  id: string
  nombre: string
  rut: string
  activo: boolean
  rolId: string | null
  permisosVistas: string[]
  password?: string
}) {
  await requireAdmin()
  const parsed = updateSchema.safeParse(data)
  if (!parsed.success) throw new Error(zodMessage(parsed.error))
  data = parsed.data

  const rut = normalizeRut(data.rut.trim())
  if (!validateRut(rut)) throw new Error('RUT inválido')

  const permisos = sanitizePermisos(data.permisosVistas)

  const pw = data.password?.trim()
  const passwordHash = pw && pw.length >= 6 ? await bcrypt.hash(pw, 12) : undefined

  await prisma.usuario.update({
    where: { id: data.id },
    data: {
      nombre: data.nombre.trim(),
      rut,
      activo: data.activo,
      rolId: parseIdOpt(data.rolId, 'Rol'),
      ...(passwordHash ? { passwordHash } : {}),
    },
  })

  await setPermisosVistas(data.id, permisos)

  revalidatePath('/dashboard/usuarios')
  revalidatePath(`/dashboard/usuarios/${data.id}`)
  revalidatePath(`/dashboard/usuarios/${data.id}/editar`)
}

export async function setUsuarioActivoAdmin(id: string, activo: boolean) {
  const { userId } = await requireAdmin()
  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) throw new Error(zodMessage(idCheck.error))
  if (id === userId && !activo) {
    throw new Error('No puede deshabilitar su propio usuario.')
  }

  const target = await prisma.usuario.findUnique({
    where: { id },
    select: { id: true, rol: { select: { nombre: true } } },
  })
  if (!target) throw new Error('Usuario no encontrado')

  if (!activo && target.rol?.nombre?.toLowerCase() === 'admin') {
    const otrosAdmin = await prisma.usuario.count({
      where: {
        activo: true,
        id: { not: id },
        rol: { nombre: 'admin' },
      },
    })
    if (otrosAdmin === 0) {
      throw new Error('Debe quedar al menos un administrador activo en el sistema.')
    }
  }

  await prisma.usuario.update({
    where: { id },
    data: { activo },
  })

  revalidatePath('/dashboard/usuarios')
  revalidatePath(`/dashboard/usuarios/${id}`)
  revalidatePath(`/dashboard/usuarios/${id}/editar`)
}
