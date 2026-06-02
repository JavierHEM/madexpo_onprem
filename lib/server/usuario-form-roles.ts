import { prisma } from '@/lib/prisma'
import { ROL_ADMIN, ROL_OPERATOR, ROL_VIEWER } from '@/lib/roles'

export type UsuarioFormRolOption = {
  id: string
  nombre: string
  label: string
}

const SYSTEM_ROLES: { nombre: string; descripcion: string }[] = [
  { nombre: ROL_ADMIN, descripcion: 'Acceso total al sistema y maestros' },
  { nombre: ROL_VIEWER, descripcion: 'Acceso completo en modo solo lectura (sin maestros ni edición)' },
  { nombre: ROL_OPERATOR, descripcion: 'Acceso parcial según permisos de vista asignados' },
]

export const ROL_USUARIO_LABELS: Record<string, string> = {
  [ROL_ADMIN]: 'Administrador',
  [ROL_VIEWER]: 'Viewer (solo lectura)',
  [ROL_OPERATOR]: 'Operator (permisos por vista)',
}

/** Garantiza roles admin, viewer y operator en BD y los devuelve para el formulario. */
export async function getUsuarioFormRoles(options?: {
  /** Incluye el rol actual del usuario al editar (si no es uno de los roles de sistema). */
  includeRolId?: string | null
}): Promise<UsuarioFormRolOption[]> {
  for (const def of SYSTEM_ROLES) {
    await prisma.rol.upsert({
      where: { nombre: def.nombre },
      create: { nombre: def.nombre, descripcion: def.descripcion, activo: true },
      update: { descripcion: def.descripcion, activo: true },
    })
  }

  const rows = await prisma.rol.findMany({
    where: { nombre: { in: SYSTEM_ROLES.map((r) => r.nombre) }, activo: true },
    select: { id: true, nombre: true },
  })

  const list = SYSTEM_ROLES.map((def) => {
    const row = rows.find((r) => r.nombre === def.nombre)
    if (!row) return null
    return {
      id: row.id.toString(),
      nombre: row.nombre,
      label: ROL_USUARIO_LABELS[row.nombre] ?? row.nombre,
    }
  }).filter((r): r is UsuarioFormRolOption => r !== null)

  const extraId = options?.includeRolId?.trim()
  if (extraId && !list.some((r) => r.id === extraId)) {
    const extra = await prisma.rol.findUnique({
      where: { id: BigInt(extraId) },
      select: { id: true, nombre: true },
    })
    if (extra) {
      list.push({
        id: extra.id.toString(),
        nombre: extra.nombre,
        label: ROL_USUARIO_LABELS[extra.nombre] ?? extra.nombre,
      })
    }
  }

  return list
}
