'use server'

import { revalidatePath } from 'next/cache'
import { getServerSession } from 'next-auth'
import bcrypt from 'bcryptjs'
import { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ALL_PERMISSION_IDS } from '@/lib/permissions'
import { normalizeRut, validateRut } from '@/lib/rut'

async function requireAdmin() {
  const s = await getServerSession(authOptions)
  if (!s?.user?.isAdmin) throw new Error('Solo administradores pueden gestionar usuarios')
  return s
}

function sanitizePermisos(ids: string[]): string[] {
  const valid = new Set(ALL_PERMISSION_IDS)
  return Array.from(new Set(ids.filter((id) => valid.has(id))))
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
      rolId: data.rolId ? BigInt(data.rolId) : null,
      ...(passwordHash ? { passwordHash } : {}),
    },
  })

  /** `permisos_vistas` vía SQL para no depender de `prisma generate` con el cliente al día. */
  if (permisos.length === 0) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE usuarios SET permisos_vistas = ARRAY[]::text[] WHERE id = ${data.id}::uuid
    `)
  } else {
    const elems = permisos.map((p) => Prisma.sql`${p}`)
    await prisma.$executeRaw(Prisma.sql`
      UPDATE usuarios
      SET permisos_vistas = ARRAY[${Prisma.join(elems)}]::text[]
      WHERE id = ${data.id}::uuid
    `)
  }

  revalidatePath('/dashboard/usuarios')
  revalidatePath(`/dashboard/usuarios/${data.id}`)
}
