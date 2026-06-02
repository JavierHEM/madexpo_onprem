import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { normalizeRut, validateRut } from '@/lib/rut'

export type AuthUser = {
  id: string
  name: string
  email: string
  rut: string
  rolNombre: string
  permisosVistas: string[]
}

/**
 * Valida RUT + contraseña contra la base de datos.
 * Usado por NextAuth (`authorize`) y por el login vía Server Action.
 */
export async function validateCredentials(
  rawRut: string,
  password: string
): Promise<AuthUser | null> {
  const rut = normalizeRut(rawRut.trim())
  if (!validateRut(rut)) return null

  const usuario = await prisma.usuario.findUnique({
    where: { rut },
    include: { rol: true },
  })
  if (!usuario || !usuario.activo) return null

  const ok = await bcrypt.compare(password, usuario.passwordHash)
  if (!ok) return null

  const rolNombre = usuario.rol?.nombre?.trim() ?? ''

  return {
    id: usuario.id,
    name: usuario.nombre ?? usuario.rut ?? '',
    email: usuario.email ?? `${usuario.rut ?? 'user'}@sigo.local`,
    rut: usuario.rut ?? '',
    rolNombre,
    permisosVistas: usuario.permisosVistas ?? [],
  }
}
