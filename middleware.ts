import { NextRequest, NextResponse } from 'next/server'
import { withAuth, type NextRequestWithAuth } from 'next-auth/middleware'
import type { NextFetchEvent } from 'next/server'
import { canAccessPath } from '@/lib/permissions'
import {
  canAccessReportesPath,
  isAdminRole,
  isOperationalWriteUiPath,
  isReportesPath,
  isViewerRole,
  normalizeRolNombre,
} from '@/lib/roles'

/** Rutas de maestros + usuarios: solo rol `admin` (JWT `rolNombre`). */
const MAESTRO_PREFIXES = [
  '/dashboard/maestros',
  '/dashboard/proveedores',
  '/dashboard/predios',
  '/dashboard/categorias',
  '/dashboard/subcategorias',
  '/dashboard/trozos',
  '/dashboard/maquinas',
  '/dashboard/tiempos-muertos',
  '/dashboard/mermas',
  '/dashboard/centro-costos',
  '/dashboard/productos',
  '/dashboard/proceso-configuraciones',
  '/dashboard/usuarios',
]

const SENSITIVE_LOGIN_PARAMS = ['password', 'rut', 'csrfToken']

function isMaestroPath(pathname: string): boolean {
  return MAESTRO_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/** Evita que credenciales queden en la barra de direcciones (p. ej. formulario enviado por GET). */
function redirectIfSensitiveLoginQuery(req: NextRequest): NextResponse | null {
  if (req.nextUrl.pathname !== '/login') return null
  const hasSensitive = SENSITIVE_LOGIN_PARAMS.some((key) => req.nextUrl.searchParams.has(key))
  if (!hasSensitive) return null
  return NextResponse.redirect(new URL('/login', req.url))
}

const dashboardAuth = withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const path = req.nextUrl.pathname
    const rolNombre = (token?.rolNombre as string | undefined) ?? ''
    const rol = normalizeRolNombre(rolNombre)
    const isAdmin = isAdminRole(rol)
    const permisos = (token?.permisosVistas as string[] | undefined) ?? []

    if (isMaestroPath(path) && !isAdmin) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }
    if (isReportesPath(path) && !canAccessReportesPath(rol, path, permisos)) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }
    if (isViewerRole(rol) && isOperationalWriteUiPath(path)) {
      const back = path.replace(/\/editar\/?$/, '').replace(/\/nuevo\/?$/, '') || '/dashboard'
      return NextResponse.redirect(new URL(back, req.url))
    }
    if (!canAccessPath(path, permisos, rolNombre)) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }
    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
)

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  const loginRedirect = redirectIfSensitiveLoginQuery(req)
  if (loginRedirect) return loginRedirect

  if (req.nextUrl.pathname.startsWith('/dashboard')) {
    return dashboardAuth(req as NextRequestWithAuth, event)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/login', '/dashboard/:path*'],
}
