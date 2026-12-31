/**
 * Permisos por vista (whitelist) para rol `operator`.
 * `admin` y `viewer` tienen acceso operativo completo (viewer solo lectura).
 * Códigos alineados a rutas del dashboard.
 */

import {
  canAccessReportesPath,
  canAccessVerInventarioHistorial,
  hasFullOperationalView,
  isAdminRole,
  isReportesPath,
  isVerInventarioStockPath,
  normalizeRolNombre,
} from '@/lib/roles'

export type PathAccessRequirement =
  | { type: 'none' }
  | { type: 'deny' }
  | { type: 'one'; perm: string }
  | { type: 'any'; perms: string[] }

/** Definición para UI (checkboxes) y documentación. */
export const PERMISSION_GROUPS: {
  title: string
  items: { id: string; label: string }[]
}[] = [
  {
    title: 'Resumen',
    items: [
      { id: 'inventario', label: 'Inventario' },
      { id: 'ventas_salidas', label: 'Salidas' },
    ],
  },
  {
    title: 'Recepción y descortezado',
    items: [
      { id: 'recepcion', label: 'Recepción de trozos' },
      { id: 'descortezado', label: 'Descortezado' },
    ],
  },
  {
    title: 'Aserradero',
    items: [
      { id: 'aserrio_consumo', label: 'Consumo' },
      { id: 'aserrio_produccion', label: 'Producción' },
    ],
  },
  {
    title: 'Re-aserrío',
    items: [
      { id: 'reaserrio_consumo', label: 'Consumo' },
      { id: 'reaserrio_produccion', label: 'Producción' },
    ],
  },
  {
    title: 'Cámara de secado',
    items: [
      { id: 'camara_consumo', label: 'Consumo' },
      { id: 'camara_produccion', label: 'Producción' },
    ],
  },
  {
    title: 'Reportes',
    items: [{ id: 'reportes_recepcion', label: 'Reportes de recepción (sin valorizado)' }],
  },
  {
    title: 'Remanufacturas',
    items: [
      { id: 'rm_s1_consumo', label: 'Sector 1 — Consumo' },
      { id: 'rm_s1_produccion', label: 'Sector 1 — Producción' },
      { id: 'rm_s2_consumo', label: 'Sector 2 — Consumo' },
      { id: 'rm_s2_produccion', label: 'Sector 2 — Producción' },
    ],
  },
]

export const ALL_PERMISSION_IDS = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.id))

export function pathAccessRequirement(pathname: string): PathAccessRequirement {
  if (pathname === '/dashboard' || pathname === '/dashboard/') return { type: 'none' }
  /** Manual de ayuda: visible para cualquier usuario con sesión. */
  if (pathname.startsWith('/dashboard/ayuda')) return { type: 'none' }
  if (pathname.startsWith('/dashboard/consulta-qr')) return { type: 'none' }
  if (pathname.startsWith('/dashboard/stock-cancha')) return { type: 'none' }

  if (pathname === '/dashboard/aserrio' || pathname === '/dashboard/aserrio/') {
    return { type: 'any', perms: ['aserrio_consumo', 'aserrio_produccion'] }
  }
  if (pathname.startsWith('/dashboard/aserrio')) {
    if (pathname.includes('consumo')) return { type: 'one', perm: 'aserrio_consumo' }
    if (pathname.includes('produccion')) return { type: 'one', perm: 'aserrio_produccion' }
    return { type: 'any', perms: ['aserrio_consumo', 'aserrio_produccion'] }
  }

  if (pathname === '/dashboard/reaserrio' || pathname === '/dashboard/reaserrio/') {
    return { type: 'any', perms: ['reaserrio_consumo', 'reaserrio_produccion'] }
  }
  if (pathname.startsWith('/dashboard/reaserrio')) {
    if (pathname.includes('consumo')) return { type: 'one', perm: 'reaserrio_consumo' }
    if (pathname.includes('produccion')) return { type: 'one', perm: 'reaserrio_produccion' }
    return { type: 'any', perms: ['reaserrio_consumo', 'reaserrio_produccion'] }
  }

  if (pathname === '/dashboard/camara-secado' || pathname === '/dashboard/camara-secado/') {
    return { type: 'any', perms: ['camara_consumo', 'camara_produccion'] }
  }
  if (pathname.startsWith('/dashboard/camara-secado')) {
    if (pathname.includes('consumo')) return { type: 'one', perm: 'camara_consumo' }
    if (pathname.includes('produccion')) return { type: 'one', perm: 'camara_produccion' }
    return { type: 'any', perms: ['camara_consumo', 'camara_produccion'] }
  }

  if (pathname === '/dashboard/remanufacturas' || pathname === '/dashboard/remanufacturas/') {
    return {
      type: 'any',
      perms: ['rm_s1_consumo', 'rm_s1_produccion', 'rm_s2_consumo', 'rm_s2_produccion'],
    }
  }
  if (pathname.startsWith('/dashboard/remanufacturas')) {
    if (pathname.includes('/sector/1/consumo')) return { type: 'one', perm: 'rm_s1_consumo' }
    if (pathname.includes('/sector/1/produccion')) return { type: 'one', perm: 'rm_s1_produccion' }
    if (pathname.includes('/sector/2/consumo')) return { type: 'one', perm: 'rm_s2_consumo' }
    if (pathname.includes('/sector/2/produccion')) return { type: 'one', perm: 'rm_s2_produccion' }
    return {
      type: 'any',
      perms: ['rm_s1_consumo', 'rm_s1_produccion', 'rm_s2_consumo', 'rm_s2_produccion'],
    }
  }

  if (pathname.startsWith('/dashboard/ventas-salidas')) {
    return { type: 'one', perm: 'ventas_salidas' }
  }
  if (isVerInventarioStockPath(pathname)) {
    return { type: 'none' }
  }
  if (pathname.startsWith('/dashboard/inventario')) {
    return { type: 'one', perm: 'inventario' }
  }
  if (pathname.startsWith('/dashboard/recepcion')) {
    return { type: 'one', perm: 'recepcion' }
  }
  if (pathname.startsWith('/dashboard/descortezado')) {
    return { type: 'one', perm: 'descortezado' }
  }
  if (isReportesPath(pathname)) {
    return { type: 'none' }
  }

  return { type: 'deny' }
}

export function canAccessPath(
  pathname: string,
  permisosVistas: string[],
  rolNombre: string
): boolean {
  const rol = normalizeRolNombre(rolNombre)
  if (isAdminRole(rol)) return true
  if (pathname === '/dashboard' || pathname === '/dashboard/') return true

  if (isVerInventarioStockPath(pathname)) {
    return canAccessVerInventarioHistorial(rol)
  }

  if (isReportesPath(pathname)) {
    return canAccessReportesPath(rol, pathname, permisosVistas)
  }

  if (hasFullOperationalView(rol)) {
    const req = pathAccessRequirement(pathname)
    if (req.type === 'deny') return false
    return true
  }

  const req = pathAccessRequirement(pathname)
  if (req.type === 'none') return true
  if (req.type === 'deny') return false
  if (req.type === 'one') return permisosVistas.includes(req.perm)
  return req.perms.some((p) => permisosVistas.includes(p))
}

/** Para filtrar ítems del menú por href. */
export function canSeeNavHref(
  href: string,
  permisosVistas: string[],
  rolNombre: string
): boolean {
  const base = href.split('?')[0] ?? href
  return canAccessPath(base, permisosVistas, rolNombre)
}
