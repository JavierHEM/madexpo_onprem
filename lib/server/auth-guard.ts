import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Session } from 'next-auth'
import { buildSessionUserFlags } from '@/lib/session-user'
import { canAccessReportes } from '@/lib/roles'

export type AuthGuardResult = {
  session: Session
  userId: string
  isAdmin: boolean
  isViewer: boolean
  canEdit: boolean
  rolNombre: string
  permisosVistas: string[]
}

export async function requireAuth(): Promise<AuthGuardResult> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    throw new Error('No autenticado')
  }
  const rolNombre = session.user.rolNombre ?? ''
  const flags = buildSessionUserFlags(rolNombre)
  return {
    session,
    userId: session.user.id as string,
    isAdmin: flags.isAdmin,
    isViewer: flags.isViewer,
    canEdit: flags.canEdit,
    rolNombre: flags.rolNombre,
    permisosVistas: session.user.permisosVistas ?? [],
  }
}

export async function requireCanEdit(): Promise<AuthGuardResult> {
  const auth = await requireAuth()
  if (!auth.canEdit) {
    throw new Error('Su rol solo permite consultar. No puede modificar datos.')
  }
  return auth
}

export async function requireAdmin(): Promise<AuthGuardResult> {
  const auth = await requireAuth()
  if (!auth.isAdmin) {
    throw new Error('Solo administradores pueden realizar esta acción')
  }
  return auth
}

export async function requireReportes(): Promise<AuthGuardResult> {
  const auth = await requireAuth()
  if (!canAccessReportes(auth.rolNombre)) {
    throw new Error('No tiene permisos para acceder a reportes')
  }
  return auth
}

export async function getCurrentUser() {
  const auth = await requireAuth()
  const user = await prisma.usuario.findUnique({
    where: { id: auth.userId },
    include: { rol: true },
  })
  if (!user || !user.activo) {
    throw new Error('Usuario no encontrado o inactivo')
  }
  return {
    id: user.id,
    nombre: user.nombre,
    rut: user.rut,
    email: user.email,
    rolId: user.rolId,
    rolNombre: user.rol?.nombre ?? '',
    permisosVistas: user.permisosVistas ?? [],
    estaciones: user.estaciones ?? [],
    activo: user.activo,
  }
}

export async function getSessionUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions)
  return (session?.user?.id as string | undefined) ?? null
}
