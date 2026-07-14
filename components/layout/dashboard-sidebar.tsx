'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { canSeeNavHref } from '@/lib/permissions'
import {
  LayoutDashboard,
  Package,
  Settings,
  Truck,
  Box,
  Wallet,
  ClipboardCheck,
  Axe,
  Tag,
  ChevronRight,
  Scissors,
  Sliders,
  Wind,
  Layers,
  Timer,
  PackageX,
  PackageOpen,
  Warehouse,
  Users,
  BookOpen,
  QrCode,
  MapPinned,
  BarChart3,
  Trees,
} from 'lucide-react'
import { canAccessReportes } from '@/lib/roles'

interface MenuItem {
  title: string
  href: string
  icon?: React.ComponentType<{ className?: string }>
  exact?: boolean
}

interface MenuSection {
  title: string
  items: MenuItem[]
  expandable?: boolean
}

const menuSections: MenuSection[] = [
  {
    title: 'RESUMEN',
    expandable: false,
    items: [
      { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, exact: true },
      { title: 'Inventario', href: '/dashboard/inventario', icon: Warehouse },
      { title: 'Stock en Cancha', href: '/dashboard/stock-cancha', icon: Trees },
      { title: 'Salidas', href: '/dashboard/ventas-salidas', icon: PackageOpen },
      { title: 'Consulta QR', href: '/dashboard/consulta-qr', icon: QrCode },
      { title: 'Reportes', href: '/dashboard/reportes', icon: BarChart3 },
      { title: 'Ayuda', href: '/dashboard/ayuda', icon: BookOpen },
    ],
  },
  {
    title: 'RECEPCION DE TROZOS',
    expandable: false,
    items: [{ title: 'Recepción de trozos', href: '/dashboard/recepcion', icon: ClipboardCheck }],
  },
  {
    title: 'DESCORTEZADO',
    expandable: false,
    items: [{ title: 'Descortezado', href: '/dashboard/descortezado', icon: Axe }],
  },
  {
    title: 'ASERRADERO',
    expandable: true,
    items: [
      { title: 'Consumo', href: '/dashboard/aserrio/consumo', icon: Scissors },
      { title: 'Producción', href: '/dashboard/aserrio/produccion', icon: Scissors },
    ],
  },
  {
    title: 'RE-ASERRIO',
    expandable: true,
    items: [
      { title: 'Consumo', href: '/dashboard/reaserrio/consumo', icon: Scissors },
      { title: 'Producción', href: '/dashboard/reaserrio/produccion', icon: Scissors },
    ],
  },
  {
    title: 'CÁMARA DE SECADO',
    expandable: true,
    items: [
      { title: 'Consumo', href: '/dashboard/camara-secado/consumo', icon: Wind },
      { title: 'Producción', href: '/dashboard/camara-secado/produccion', icon: Wind },
    ],
  },
  {
    title: 'REMANUFACTURAS',
    expandable: true,
    items: [
      { title: 'Sector 1 — Consumo', href: '/dashboard/remanufacturas/sector/1/consumo', icon: Layers },
      { title: 'Sector 1 — Producción', href: '/dashboard/remanufacturas/sector/1/produccion', icon: Layers },
      { title: 'Sector 2 — Consumo', href: '/dashboard/remanufacturas/sector/2/consumo', icon: Layers },
      { title: 'Sector 2 — Producción', href: '/dashboard/remanufacturas/sector/2/produccion', icon: Layers },
    ],
  },
  {
    title: 'MAESTROS',
    expandable: true,
    items: [
      { title: 'Usuarios y permisos', href: '/dashboard/usuarios', icon: Users },
      { title: 'Proveedores y predios', href: '/dashboard/proveedores', icon: Truck },
      { title: 'Categorías y subcategorías', href: '/dashboard/categorias', icon: Tag },
      { title: 'Trozos', href: '/dashboard/trozos', icon: Box },
      { title: 'Máquinas', href: '/dashboard/maquinas', icon: Settings },
      { title: 'Tiempos muertos', href: '/dashboard/tiempos-muertos', icon: Timer },
      { title: 'Mermas', href: '/dashboard/mermas', icon: PackageX },
      { title: 'Centros de Costo', href: '/dashboard/centro-costos', icon: Wallet },
      { title: 'Productos', href: '/dashboard/productos', icon: Package },
      { title: 'Inventario — sectores', href: '/dashboard/inventario/sectores', icon: MapPinned },
      { title: 'Config. Procesos', href: '/dashboard/proceso-configuraciones', icon: Sliders },
    ],
  },
]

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

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    ASERRADERO: true,
    'RE-ASERRIO': false,
    'CÁMARA DE SECADO': false,
    REMANUFACTURAS: false,
    MAESTROS: false,
  })

  const toggleSection = (title: string) => {
    setOpenSections((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  function canShowItem(item: MenuItem): boolean {
    if (isLoading) return true
    if (item.href === '/dashboard/reportes' || item.href.startsWith('/dashboard/reportes/')) {
      return canAccessReportes(rolNombre)
    }
    if (isAdmin) return true
    if (item.href === '/dashboard' && item.exact) return true
    return canSeeNavHref(item.href, perms, rolNombre)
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
      <div className="flex h-20 shrink-0 items-center gap-3 border-b border-sidebar-border px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground">
          <Box className="h-5 w-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-foreground">MADEXPO</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1.5">
        <nav className="space-y-1">
          {menuSections.map((section, idx) => {
            if (section.title === 'MAESTROS' && !isLoading && !isAdmin) {
              return null
            }

            const visibleItems = section.items.filter(canShowItem)
            if (visibleItems.length === 0) {
              return null
            }

            const isExpandable = section.expandable && visibleItems.length > 1
            const isOpen = openSections[section.title] ?? false

            return (
              <div key={idx} className="space-y-0.5">
                {isExpandable ? (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleSection(section.title)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors',
                        'text-foreground/90 hover:bg-sidebar-accent hover:text-foreground'
                      )}
                    >
                      <span className="uppercase tracking-wide">{section.title}</span>
                      <ChevronRight className={cn('h-4 w-4 shrink-0 transition-transform', isOpen && 'rotate-90')} />
                    </button>
                    <div
                      className={cn(
                        'overflow-hidden transition-all duration-200 ease-out',
                        isOpen ? 'max-h-[800px] opacity-100' : 'max-h-0 opacity-0'
                      )}
                    >
                      {visibleItems.map((item) => {
                        const Icon = item.icon
                        const isAserrConsumo = item.href === '/dashboard/aserrio/consumo'
                        const isAserrProduccion = item.href === '/dashboard/aserrio/produccion'
                        const isReasConsumo = item.href === '/dashboard/reaserrio/consumo'
                        const isReasProduccion = item.href === '/dashboard/reaserrio/produccion'
                        const isCamConsumo = item.href === '/dashboard/camara-secado/consumo'
                        const isCamProduccion = item.href === '/dashboard/camara-secado/produccion'
                        const isRmS1Consumo = item.href === '/dashboard/remanufacturas/sector/1/consumo'
                        const isRmS1Prod = item.href === '/dashboard/remanufacturas/sector/1/produccion'
                        const isRmS2Consumo = item.href === '/dashboard/remanufacturas/sector/2/consumo'
                        const isRmS2Prod = item.href === '/dashboard/remanufacturas/sector/2/produccion'

                        let isActive = false
                        if (isAserrConsumo) {
                          isActive =
                            pathname === '/dashboard/aserrio/consumo' ||
                            pathname.startsWith('/dashboard/aserrio/nuevo/consumo') ||
                            pathname.includes('/editar/consumo')
                        } else if (isAserrProduccion) {
                          isActive =
                            pathname === '/dashboard/aserrio/produccion' ||
                            pathname.startsWith('/dashboard/aserrio/nuevo/produccion') ||
                            pathname.includes('/editar/produccion')
                        } else if (isReasConsumo) {
                          isActive =
                            pathname === '/dashboard/reaserrio/consumo' ||
                            pathname.startsWith('/dashboard/reaserrio/nuevo/consumo') ||
                            pathname.includes('/editar/consumo')
                        } else if (isReasProduccion) {
                          isActive =
                            pathname === '/dashboard/reaserrio/produccion' ||
                            pathname.startsWith('/dashboard/reaserrio/nuevo/produccion') ||
                            pathname.includes('/editar/produccion')
                        } else if (isCamConsumo) {
                          isActive = pathname === '/dashboard/camara-secado/consumo'
                        } else if (isCamProduccion) {
                          isActive = pathname === '/dashboard/camara-secado/produccion'
                        } else if (isRmS1Consumo) {
                          isActive = pathname === '/dashboard/remanufacturas/sector/1/consumo'
                        } else if (isRmS1Prod) {
                          isActive = pathname === '/dashboard/remanufacturas/sector/1/produccion'
                        } else if (isRmS2Consumo) {
                          isActive = pathname === '/dashboard/remanufacturas/sector/2/consumo'
                        } else if (isRmS2Prod) {
                          isActive = pathname === '/dashboard/remanufacturas/sector/2/produccion'
                        } else {
                          const basePath = item.href.split('?')[0]
                          isActive = item.exact ? pathname === item.href : pathname.startsWith(basePath)
                        }

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                              'flex items-center gap-2.5 rounded-lg py-2 pl-5 pr-3 text-sm transition-colors',
                              isActive
                                ? 'bg-primary text-primary-foreground'
                                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground'
                            )}
                          >
                            {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" />}
                            {item.title}
                          </Link>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {section.title}
                    </div>
                    {visibleItems.map((item) => {
                      const Icon = item.icon
                      let isActive = false
                      if (item.exact) {
                        isActive = pathname === item.href
                      } else if (item.href === '/dashboard/inventario') {
                        isActive =
                          pathname === '/dashboard/inventario' ||
                          pathname.startsWith('/dashboard/inventario/toma') ||
                          pathname.startsWith('/dashboard/inventario/stock-paquetes')
                      } else {
                        isActive = pathname.startsWith(item.href.split('?')[0])
                      }
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={cn(
                            'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
                            isActive
                              ? 'bg-primary text-primary-foreground'
                              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground'
                          )}
                        >
                          {Icon && <Icon className="h-4 w-4 shrink-0 opacity-80" />}
                          {item.title}
                        </Link>
                      )
                    })}
                  </>
                )}
              </div>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}
