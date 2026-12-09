'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { ChevronRight, MapPin, Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { EMPRESA } from '@/lib/empresa'
import { migasDeRuta } from './menu-config'

function saludo(hora: number) {
  if (hora < 12) return 'Buenos días'
  if (hora < 20) return 'Buenas tardes'
  return 'Buenas noches'
}

/** En Inicio la cabecera reemplaza las migas por el saludo y la fecha (el menú ya marca "Inicio"). */
function SaludoInicio({ nombre }: { nombre: string }) {
  const ahora = new Date()
  const primerNombre = nombre.trim().split(/\s+/)[0]
  const fecha = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).format(ahora)
  return (
    <p className="min-w-0 flex-1 truncate text-sm" suppressHydrationWarning>
      <span className="font-semibold text-foreground">
        {saludo(ahora.getHours())}
        {primerNombre ? `, ${primerNombre}` : ''}
      </span>
      <span className="hidden text-muted-foreground sm:inline"> · {fecha.charAt(0).toUpperCase() + fecha.slice(1)}</span>
    </p>
  )
}

export function DashboardHeader({ onMenuClick }: { onMenuClick?: () => void }) {
  const { data: session } = useSession()
  const pathname = usePathname()
  const migas = migasDeRuta(pathname)
  const enInicio = pathname === '/dashboard'
  const rut = session?.user?.rut ?? ''
  const name = session?.user?.name ?? rut ?? 'Usuario'
  const initials =
    name
      .split(/\s+/)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U'

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-card print:hidden">
      <div className="flex h-16 items-center px-4 md:px-6">
        <Button variant="ghost" size="icon" className="mr-2 md:hidden" type="button" onClick={onMenuClick}>
          <Menu className="h-5 w-5" />
          <span className="sr-only">Menú</span>
        </Button>
        {enInicio ? (
          <SaludoInicio nombre={session?.user?.name ?? ''} />
        ) : (
          <nav aria-label="Ubicación" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
              {migas.map((m, i) => {
                const ultima = i === migas.length - 1
                return (
                  <li
                    key={`${m.titulo}-${i}`}
                    className={ultima ? 'flex min-w-0 items-center gap-1.5' : 'hidden items-center gap-1.5 sm:flex'}
                    aria-current={ultima ? 'page' : undefined}
                  >
                    {i > 0 ? <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden /> : null}
                    {!ultima && m.href ? (
                      <Link href={m.href} className="truncate rounded-sm hover:text-foreground hover:underline">
                        {m.titulo}
                      </Link>
                    ) : (
                      <span className={ultima ? 'truncate font-semibold text-foreground' : 'truncate'}>{m.titulo}</span>
                    )}
                  </li>
                )
              })}
            </ol>
          </nav>
        )}
        <div className="flex shrink-0 items-center justify-end">
          <div className="flex items-center gap-2 md:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-info/10 px-2.5 py-0.5 text-xs font-semibold text-info sm:inline-flex">
              <MapPin className="h-3 w-3" aria-hidden />
              Planta {EMPRESA.ciudad}
            </span>
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="relative h-9 w-9 rounded-full ring-2 ring-border/50 transition-all hover:ring-primary/50"
                  type="button"
                >
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initials}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{name}</p>
                    <p className="text-xs leading-none text-muted-foreground font-mono">{rut || '—'}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard" className="w-full cursor-pointer">
                    Inicio
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => signOut({ callbackUrl: '/login' })}
                >
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  )
}
