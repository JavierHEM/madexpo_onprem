'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { ChevronRight } from 'lucide-react'
import { EMPRESA, EMPRESA_LOGO_URL } from '@/lib/empresa'
import { cn } from '@/lib/utils'
import { canSeeNavHref } from '@/lib/permissions'
import { canAccessReportesPath } from '@/lib/roles'
import { esGrupo, itemActivo, menuAreas, menuAyuda, type MenuGroup, type MenuItem } from './menu-config'

const CLAVE_ABIERTOS = 'sigo.menu.abiertos'

const FOCO = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar'

/** Ids (grupo y área) que contienen la ruta activa, para abrirlos solos */
function idsConRutaActiva(pathname: string): string[] {
  const ids: string[] = []
  for (const area of menuAreas) {
    for (const node of area.nodes) {
      if (esGrupo(node)) {
        if (node.items.some((i) => itemActivo(i, pathname))) ids.push(node.id)
      } else if (area.plegable && itemActivo(node, pathname)) {
        ids.push(area.id)
      }
    }
  }
  return ids
}

interface DashboardSidebarProps {
  className?: string
}

export function DashboardSidebar({ className }: DashboardSidebarProps) {
  const pathname = usePathname()
  const { data: session, status } = useSession()
  const isLoading = status === 'loading'
  const isAdmin = session?.user?.isAdmin ?? false
  const rolNombre = session?.user?.rolNombre ?? ''
  const perms = session?.user?.permisosVistas ?? []

  // Estado abierto/cerrado por id; se lee de localStorage tras montar (hidratación segura)
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({})
  const cargado = useRef(false)

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CLAVE_ABIERTOS)
      if (guardado) setAbiertos((prev) => ({ ...JSON.parse(guardado), ...prev }))
    } catch {
      // almacenamiento no disponible o contenido inválido: se ignora
    }
    cargado.current = true
  }, [])

  // La sección con la ruta activa se abre sola
  useEffect(() => {
    const ids = idsConRutaActiva(pathname)
    if (ids.length === 0) return
    setAbiertos((prev) => (ids.every((id) => prev[id]) ? prev : { ...prev, ...Object.fromEntries(ids.map((id) => [id, true])) }))
  }, [pathname])

  // Recuerda la elección del usuario
  useEffect(() => {
    if (!cargado.current) return
    try {
      window.localStorage.setItem(CLAVE_ABIERTOS, JSON.stringify(abiertos))
    } catch {
      // ignorar
    }
  }, [abiertos])

  const alternar = (id: string) => setAbiertos((prev) => ({ ...prev, [id]: !prev[id] }))

  function canShowItem(item: MenuItem): boolean {
    if (isLoading) return true
    if (item.href === '/dashboard/reportes' || item.href.startsWith('/dashboard/reportes/')) {
      return canAccessReportesPath(rolNombre, item.href, perms)
    }
    if (isAdmin) return true
    if (item.href === '/dashboard' && item.exact) return true
    return canSeeNavHref(item.href, perms, rolNombre)
  }

  function renderItem(item: MenuItem, opciones?: { anidado?: boolean; titulo?: string; icon?: MenuItem['icon'] }) {
    const Icon = opciones?.icon ?? item.icon
    const activo = itemActivo(item, pathname)
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={activo ? 'page' : undefined}
        className={cn(
          'flex items-center gap-2.5 rounded-lg py-2 pr-3 text-sm transition-colors',
          opciones?.anidado ? 'pl-2.5' : 'pl-3',
          FOCO,
          activo
            ? 'relative bg-sidebar-active font-medium text-sidebar-active-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-r-full before:bg-madera'
            : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
        )}
      >
        {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" />}
        <span className="truncate">{opciones?.titulo ?? item.title}</span>
      </Link>
    )
  }

  function renderGrupo(grupo: MenuGroup) {
    const visibles = grupo.items.filter(canShowItem)
    if (visibles.length === 0) return null
    // Un solo ítem visible: se muestra directo, con el nombre del proceso
    if (visibles.length === 1) {
      return renderItem(visibles[0], { titulo: `${grupo.title} · ${visibles[0].title}`, icon: grupo.icon })
    }
    const Icon = grupo.icon
    const abierto = abiertos[grupo.id] ?? false
    const tieneActivo = visibles.some((i) => itemActivo(i, pathname))
    const panelId = `menu-${grupo.id}`
    return (
      <div key={grupo.id}>
        <button
          type="button"
          onClick={() => alternar(grupo.id)}
          aria-expanded={abierto}
          aria-controls={panelId}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors',
            FOCO,
            'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            tieneActivo && !abierto ? 'font-medium text-sidebar-accent-foreground' : 'text-sidebar-foreground'
          )}
        >
          <Icon className="h-4 w-4 shrink-0 opacity-80" />
          <span className="flex-1 truncate">{grupo.title}</span>
          <ChevronRight className={cn('h-4 w-4 shrink-0 transition-transform', abierto && 'rotate-90')} />
        </button>
        {abierto && (
          <div id={panelId} className="ml-5 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2">
            {visibles.map((item) => renderItem(item, { anidado: true }))}
          </div>
        )}
      </div>
    )
  }

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 flex h-screen w-64 flex-col',
        'border-r border-sidebar-border bg-sidebar text-sidebar-foreground',
        'transition-transform duration-300 ease-in-out',
        className
      )}
    >
      <div className="flex h-16 shrink-0 items-center border-b border-sidebar-border px-4">
        {/* Logo real (JPG con fondo blanco): en modo oscuro va sobre un panel blanco para que no se vea recortado */}
        <Link
          href="/dashboard"
          className={cn('flex items-center rounded-md bg-white px-2 py-1', FOCO)}
          aria-label={`${EMPRESA.nombreCorto} — Inicio`}
        >
          <Image src={EMPRESA_LOGO_URL} alt={EMPRESA.nombreCorto} width={148} height={40} priority className="h-8 w-auto" />
        </Link>
      </div>

      <nav
        aria-label="Menú principal"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1.5"
      >
        {menuAreas.map((area) => {
          if (area.soloAdmin && !isLoading && !isAdmin) return null

          const contenido = area.nodes
            .map((node) => (esGrupo(node) ? renderGrupo(node) : canShowItem(node) ? renderItem(node) : null))
            .filter((el) => el !== null)
          if (contenido.length === 0) return null

          const abierto = !area.plegable || (abiertos[area.id] ?? false)
          const panelId = `menu-${area.id}`

          return (
            <div key={area.id} className="space-y-0.5">
              {area.title &&
                (area.plegable ? (
                  <button
                    type="button"
                    onClick={() => alternar(area.id)}
                    aria-expanded={abierto}
                    aria-controls={panelId}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-3 pb-1 pt-2 text-left text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted transition-colors hover:text-sidebar-accent-foreground',
                      FOCO
                    )}
                  >
                    {area.title}
                    <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 transition-transform', abierto && 'rotate-90')} />
                  </button>
                ) : (
                  <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">
                    {area.title}
                  </div>
                ))}
              {abierto && (
                <div id={panelId} className="space-y-0.5">
                  {contenido}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      {canShowItem(menuAyuda) && (
        <div className="shrink-0 border-t border-sidebar-border px-3 py-3">{renderItem(menuAyuda)}</div>
      )}
    </aside>
  )
}
