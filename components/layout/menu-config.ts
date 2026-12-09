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
  Scissors,
  Sliders,
  Wind,
  Hammer,
  Slice,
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

export type IconoMenu = React.ComponentType<{ className?: string }>

export interface MenuItem {
  title: string
  href: string
  icon?: IconoMenu
  /** Activo solo con la ruta exacta */
  exact?: boolean
  /** Regla propia para marcar el ítem como activo (por defecto: prefijo de href) */
  isActive?: (pathname: string) => boolean
}

/** Grupo plegable de un proceso (Consumo / Producción) */
export interface MenuGroup {
  id: string
  title: string
  icon: IconoMenu
  items: MenuItem[]
}

export type MenuNode = MenuItem | MenuGroup

export interface MenuArea {
  id: string
  /** Sin título: los ítems se muestran sin encabezado */
  title?: string
  /** El encabezado pliega/despliega el área completa */
  plegable?: boolean
  /** Solo visible para administradores */
  soloAdmin?: boolean
  nodes: MenuNode[]
}

export function esGrupo(node: MenuNode): node is MenuGroup {
  return 'items' in node
}

// Rutas de aserrío/re-aserrío: la edición y creación cuelgan de /nuevo y /[id]/editar
function activoProceso(base: string, tipo: 'consumo' | 'produccion') {
  return (pathname: string) =>
    pathname === `${base}/${tipo}` ||
    pathname.startsWith(`${base}/nuevo/${tipo}`) ||
    (pathname.startsWith(`${base}/`) && pathname.includes(`/editar/${tipo}`))
}

function consumoProduccion(base: string, icon: IconoMenu, conReglas = false): MenuItem[] {
  return [
    {
      title: 'Consumo',
      href: `${base}/consumo`,
      icon,
      isActive: conReglas ? activoProceso(base, 'consumo') : undefined,
    },
    {
      title: 'Producción',
      href: `${base}/produccion`,
      icon,
      isActive: conReglas ? activoProceso(base, 'produccion') : undefined,
    },
  ]
}

export interface MaestroItem extends MenuItem {
  icon: IconoMenu
  descripcion: string
}

export interface MaestroGrupo {
  id: string
  title: string
  items: MaestroItem[]
}

/** Catálogo de maestros (solo admin): alimenta la pantalla /dashboard/maestros y las migas de pan. */
export const maestrosGrupos: MaestroGrupo[] = [
  {
    id: 'abastecimiento',
    title: 'Abastecimiento',
    items: [
      { title: 'Proveedores y predios', href: '/dashboard/proveedores', icon: Truck, descripcion: 'Proveedores, predios, rol y certificación.' },
      { title: 'Trozos', href: '/dashboard/trozos', icon: Box, descripcion: 'Medidas de trozo y su m³ JAS por pieza.' },
    ],
  },
  {
    id: 'produccion',
    title: 'Producción',
    items: [
      { title: 'Máquinas', href: '/dashboard/maquinas', icon: Settings, descripcion: 'Equipos por sector y código.' },
      { title: 'Centros de costo', href: '/dashboard/centro-costos', icon: Wallet, descripcion: 'Centros de costo para consumo y mermas.' },
      { title: 'Configuración de procesos', href: '/dashboard/proceso-configuraciones', icon: Sliders, descripcion: 'Parámetros de cada proceso productivo.' },
      { title: 'Tiempos muertos', href: '/dashboard/tiempos-muertos', icon: Timer, descripcion: 'Paradas registradas por máquina.' },
      { title: 'Mermas', href: '/dashboard/mermas', icon: PackageX, descripcion: 'Pérdidas por máquina y centro de costo.' },
    ],
  },
  {
    id: 'productos',
    title: 'Productos e inventario',
    items: [
      { title: 'Productos', href: '/dashboard/productos', icon: Package, descripcion: 'Catálogo para aserradero y etiquetas.' },
      { title: 'Categorías y subcategorías', href: '/dashboard/categorias', icon: Tag, descripcion: 'Clasificación de productos.' },
      { title: 'Sectores de inventario', href: '/dashboard/inventario/sectores', icon: MapPinned, descripcion: 'Sectores y subsectores de bodega.' },
    ],
  },
  {
    id: 'acceso',
    title: 'Acceso',
    items: [
      { title: 'Usuarios y permisos', href: '/dashboard/usuarios', icon: Users, descripcion: 'Usuarios, roles y vistas permitidas.' },
    ],
  },
]

/** Maestro al que pertenece la ruta (incluye /nuevo, /[id]/editar, /subcategorias…), o null. */
export function maestroDeRuta(pathname: string): MaestroItem | null {
  const alias: Record<string, string> = { '/dashboard/subcategorias': '/dashboard/categorias', '/dashboard/predios': '/dashboard/proveedores' }
  let mejor: MaestroItem | null = null
  for (const g of maestrosGrupos) {
    for (const m of g.items) {
      const coincide = (base: string) => pathname === base || pathname.startsWith(`${base}/`)
      const ok = coincide(m.href) || Object.entries(alias).some(([a, destino]) => destino === m.href && coincide(a))
      if (ok && (!mejor || m.href.length > mejor.href.length)) mejor = m
    }
  }
  return mejor
}

export const menuAreas: MenuArea[] = [
  {
    id: 'inicio',
    nodes: [{ title: 'Inicio', href: '/dashboard', icon: LayoutDashboard, exact: true }],
  },
  {
    id: 'operacion',
    title: 'Operación',
    nodes: [
      { title: 'Recepción de trozos', href: '/dashboard/recepcion', icon: ClipboardCheck },
      { title: 'Descortezado', href: '/dashboard/descortezado', icon: Axe },
      {
        title: 'Inventario',
        href: '/dashboard/inventario',
        icon: Warehouse,
        isActive: (p) =>
          p === '/dashboard/inventario' ||
          p.startsWith('/dashboard/inventario/toma') ||
          p.startsWith('/dashboard/inventario/stock-paquetes'),
      },
      { title: 'Stock en cancha', href: '/dashboard/stock-cancha', icon: Trees },
      { title: 'Salidas', href: '/dashboard/ventas-salidas', icon: PackageOpen },
      { title: 'Consulta QR', href: '/dashboard/consulta-qr', icon: QrCode },
    ],
  },
  {
    id: 'procesos',
    title: 'Procesos',
    nodes: [
      {
        id: 'aserradero',
        title: 'Aserradero',
        icon: Slice,
        items: consumoProduccion('/dashboard/aserrio', Slice, true),
      },
      {
        id: 'reaserrio',
        title: 'Re-aserrío',
        icon: Scissors,
        items: consumoProduccion('/dashboard/reaserrio', Scissors, true),
      },
      {
        id: 'camara-secado',
        title: 'Cámara de secado',
        icon: Wind,
        items: consumoProduccion('/dashboard/camara-secado', Wind),
      },
      {
        id: 'remanufactura-1',
        title: 'Remanufactura S1',
        icon: Hammer,
        items: consumoProduccion('/dashboard/remanufacturas/sector/1', Hammer),
      },
      {
        id: 'remanufactura-2',
        title: 'Remanufactura S2',
        icon: Hammer,
        items: consumoProduccion('/dashboard/remanufacturas/sector/2', Hammer),
      },
    ],
  },
  {
    id: 'analisis',
    title: 'Análisis',
    nodes: [{ title: 'Reportes', href: '/dashboard/reportes', icon: BarChart3 }],
  },
  {
    id: 'administracion',
    title: 'Administración',
    soloAdmin: true,
    nodes: [
      {
        title: 'Maestros',
        href: '/dashboard/maestros',
        icon: Settings,
        isActive: (p) => p === '/dashboard/maestros' || maestroDeRuta(p) !== null,
      },
    ],
  },
]

/** Ítem fijo al pie del sidebar */
export const menuAyuda: MenuItem = { title: 'Ayuda', href: '/dashboard/ayuda', icon: BookOpen }

export function itemActivo(item: MenuItem, pathname: string): boolean {
  if (item.isActive) return item.isActive(pathname)
  if (item.exact) return pathname === item.href
  return pathname.startsWith(item.href.split('?')[0])
}

export interface Miga {
  titulo: string
  href?: string
}

/**
 * Migas de pan para la cabecera: área › grupo › ítem activo (+ maestro / "Nuevo" / "Editar").
 * Si hay varias coincidencias se queda con la de ruta más larga (la más específica).
 */
export function migasDeRuta(pathname: string): Miga[] {
  let mejor: { migas: Miga[]; largo: number } | null = null
  const considerar = (item: MenuItem, prefijo: Miga[]) => {
    if (!itemActivo(item, pathname)) return
    const largo = item.href.length
    if (!mejor || largo > mejor.largo) mejor = { migas: [...prefijo, { titulo: item.title, href: item.href }], largo }
  }
  for (const area of menuAreas) {
    const base: Miga[] = area.title ? [{ titulo: area.title }] : []
    for (const node of area.nodes) {
      if (esGrupo(node)) node.items.forEach((i) => considerar(i, [...base, { titulo: node.title }]))
      else considerar(node, base)
    }
  }
  if (!mejor && pathname.startsWith(menuAyuda.href)) return [{ titulo: menuAyuda.title, href: menuAyuda.href }]
  const migas: Miga[] = mejor ? [...(mejor as { migas: Miga[] }).migas] : []
  const maestro = maestroDeRuta(pathname)
  if (maestro) migas.push({ titulo: maestro.title, href: maestro.href })
  if (/\/nuevo(\/|$)/.test(pathname)) migas.push({ titulo: 'Nuevo' })
  else if (/\/editar(\/|$)/.test(pathname)) migas.push({ titulo: 'Editar' })
  return migas
}
