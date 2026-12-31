/** Nombres de rol en BD (minúsculas). */
export const ROL_ADMIN = 'admin'
export const ROL_VIEWER = 'viewer'
export const ROL_OPERATOR = 'operator'

export function normalizeRolNombre(nombre: string | undefined | null): string {
  return (nombre ?? '').trim().toLowerCase()
}

export function isAdminRole(rolNombre: string | undefined | null): boolean {
  return normalizeRolNombre(rolNombre) === ROL_ADMIN
}

export function isViewerRole(rolNombre: string | undefined | null): boolean {
  return normalizeRolNombre(rolNombre) === ROL_VIEWER
}

export function isOperatorRole(rolNombre: string | undefined | null): boolean {
  return normalizeRolNombre(rolNombre) === ROL_OPERATOR
}

/** Puede crear, editar y eliminar datos operativos. */
export function canEditData(rolNombre: string | undefined | null): boolean {
  const r = normalizeRolNombre(rolNombre)
  return r === ROL_ADMIN || r === ROL_OPERATOR
}

/** Acceso a todas las vistas operativas (sin maestros). */
export function hasFullOperationalView(rolNombre: string | undefined | null): boolean {
  const r = normalizeRolNombre(rolNombre)
  return r === ROL_ADMIN || r === ROL_VIEWER
}

/** Historial «Ver inventarios» (/stock-paquetes): solo admin y viewer. */
export function canAccessVerInventarioHistorial(rolNombre: string | undefined | null): boolean {
  return isAdminRole(rolNombre) || isViewerRole(rolNombre)
}

/** Todos los reportes (producción, valorizado, etc.): solo admin y viewer. */
export function canAccessReportes(rolNombre: string | undefined | null): boolean {
  return isAdminRole(rolNombre) || isViewerRole(rolNombre)
}

export function isReportesPath(pathname: string): boolean {
  return pathname === '/dashboard/reportes' || pathname.startsWith('/dashboard/reportes/')
}

const REPORTES_RECEPCION_PREFIX = '/dashboard/reportes/recepcion'
const REPORTES_VALORIZADO_PREFIX = '/dashboard/reportes/recepcion/valorizado'

function pathStartsWith(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/** Reportes de recepción de trozos sin precios (el valorizado queda fuera). */
export function isReportesRecepcionSinPreciosPath(pathname: string): boolean {
  return (
    pathStartsWith(pathname, REPORTES_RECEPCION_PREFIX) &&
    !pathStartsWith(pathname, REPORTES_VALORIZADO_PREFIX)
  )
}

/** Permiso asignable por usuario (permisosVistas) para que un operator vea los reportes de recepción. */
export const PERM_REPORTES_RECEPCION = 'reportes_recepcion'

/**
 * Acceso al hub de reportes y a los reportes de recepción sin precios:
 * admin y viewer siempre; operator solo con el permiso `reportes_recepcion`.
 */
export function canAccessReportesRecepcion(
  rolNombre: string | undefined | null,
  permisosVistas: string[] | undefined | null
): boolean {
  if (canAccessReportes(rolNombre)) return true
  return isOperatorRole(rolNombre) && (permisosVistas ?? []).includes(PERM_REPORTES_RECEPCION)
}

/**
 * Acceso por ruta dentro de /dashboard/reportes.
 * admin/viewer: todo. operator con permiso `reportes_recepcion`: hub y reportes de recepción, salvo el valorizado.
 */
export function canAccessReportesPath(
  rolNombre: string | undefined | null,
  pathname: string,
  permisosVistas: string[] | undefined | null
): boolean {
  if (canAccessReportes(rolNombre)) return true
  if (!canAccessReportesRecepcion(rolNombre, permisosVistas)) return false
  const p = pathname.replace(/\/+$/, '')
  return p === '/dashboard/reportes' || isReportesRecepcionSinPreciosPath(p)
}

export function isVerInventarioStockPath(pathname: string): boolean {
  return (
    pathname === '/dashboard/inventario/stock-paquetes' ||
    pathname.startsWith('/dashboard/inventario/stock-paquetes/')
  )
}

/** Rutas de toma/edición de inventario (no lectura del historial). */
export function isInventarioTomaWritePath(pathname: string): boolean {
  return pathname.startsWith('/dashboard/inventario/toma/')
}

/** Pantallas de edición o alta en módulos operativos. */
export function isOperationalWriteUiPath(pathname: string): boolean {
  if (pathname.includes('/editar')) return true
  if (isInventarioTomaWritePath(pathname)) return true
  if (pathname.endsWith('/nuevo') && !pathname.startsWith('/dashboard/usuarios')) return true
  return false
}
