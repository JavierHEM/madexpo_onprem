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

/** Módulo de reportes: solo admin y viewer. */
export function canAccessReportes(rolNombre: string | undefined | null): boolean {
  return isAdminRole(rolNombre) || isViewerRole(rolNombre)
}

export function isReportesPath(pathname: string): boolean {
  return pathname === '/dashboard/reportes' || pathname.startsWith('/dashboard/reportes/')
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
