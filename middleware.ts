import { NextResponse } from 'next/server'
import { withAuth } from 'next-auth/middleware'
import { canAccessPath } from '@/lib/permissions'

/** Rutas de maestros + usuarios: solo rol `admin` (JWT `rolNombre`). */
const MAESTRO_PREFIXES = [
  '/dashboard/proveedores',
  '/dashboard/predios',
  '/dashboard/categorias',
  '/dashboard/subcategorias',
  '/dashboard/trozos',
  '/dashboard/maquinas',
  '/dashboard/tiempos-muertos',
  '/dashboard/centro-costos',
  '/dashboard/productos',
  '/dashboard/proceso-configuraciones',
  '/dashboard/usuarios',
]

function isMaestroPath(pathname: string): boolean {
  return MAESTRO_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const path = req.nextUrl.pathname
    const isAdmin = (token?.rolNombre as string | undefined)?.toLowerCase() === 'admin'
    const permisos = (token?.permisosVistas as string[] | undefined) ?? []

    if (isMaestroPath(path) && !isAdmin) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }
    if (!isAdmin && !canAccessPath(path, permisos, false)) {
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

export const config = {
  matcher: ['/dashboard/:path*'],
}
