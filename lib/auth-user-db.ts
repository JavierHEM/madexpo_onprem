import { prisma } from '@/lib/prisma'

export type AuthUserDb = {
  id: string
  name: string
  email: string
  rut: string
  rolNombre: string
  permisosVistas: string[]
}

/** Carga datos de auth/permisos desde la BD (fuente de verdad). */
export async function loadAuthUserById(userId: string): Promise<AuthUserDb | null> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    include: { rol: true },
  })
  if (!usuario || !usuario.activo) return null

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
