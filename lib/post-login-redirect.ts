import { canAccessPath, PERMISSION_GROUPS } from '@/lib/permissions'
import { hasFullOperationalView, normalizeRolNombre } from '@/lib/roles'

const PERM_TO_PATH: Record<string, string> = {
  inventario: '/dashboard/inventario',
  ventas_salidas: '/dashboard/ventas-salidas',
  recepcion: '/dashboard/recepcion',
  descortezado: '/dashboard/descortezado',
  aserrio_consumo: '/dashboard/aserrio/consumo',
  aserrio_produccion: '/dashboard/aserrio/produccion',
  reaserrio_consumo: '/dashboard/reaserrio/consumo',
  reaserrio_produccion: '/dashboard/reaserrio/produccion',
  camara_consumo: '/dashboard/camara-secado/consumo',
  camara_produccion: '/dashboard/camara-secado/produccion',
  rm_s1_consumo: '/dashboard/remanufacturas/sector/1/consumo',
  rm_s1_produccion: '/dashboard/remanufacturas/sector/1/produccion',
  rm_s2_consumo: '/dashboard/remanufacturas/sector/2/consumo',
  rm_s2_produccion: '/dashboard/remanufacturas/sector/2/produccion',
  reportes_recepcion: '/dashboard/reportes',
}

function sanitizeCallbackPath(raw: string | undefined | null): string | null {
  if (!raw?.trim()) return null
  try {
    const path = raw.startsWith('/') ? raw : new URL(raw).pathname
    if (!path.startsWith('/dashboard')) return null
    return path
  } catch {
    return null
  }
}

/** Primera vista permitida para operadores con permisos granulares. */
function defaultPathForOperator(permisosVistas: string[]): string {
  for (const group of PERMISSION_GROUPS) {
    for (const item of group.items) {
      if (permisosVistas.includes(item.id)) {
        return PERM_TO_PATH[item.id] ?? '/dashboard'
      }
    }
  }
  return '/dashboard'
}

export function resolvePostLoginPath(
  rolNombre: string,
  permisosVistas: string[],
  callbackUrl?: string | null
): string {
  const rol = normalizeRolNombre(rolNombre)
  const callbackPath = sanitizeCallbackPath(callbackUrl)

  if (callbackPath && canAccessPath(callbackPath, permisosVistas, rol)) {
    return callbackPath
  }

  if (hasFullOperationalView(rol)) {
    return '/dashboard'
  }

  return defaultPathForOperator(permisosVistas)
}
