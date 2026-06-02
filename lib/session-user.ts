import {
  canAccessVerInventarioHistorial,
  canEditData,
  isAdminRole,
  isViewerRole,
  normalizeRolNombre,
} from '@/lib/roles'

export function buildSessionUserFlags(rolNombre: string) {
  const rol = normalizeRolNombre(rolNombre)
  return {
    rolNombre: rol,
    isAdmin: isAdminRole(rol),
    isViewer: isViewerRole(rol),
    canEdit: canEditData(rol),
    canAccessVerInventario: canAccessVerInventarioHistorial(rol),
  }
}
