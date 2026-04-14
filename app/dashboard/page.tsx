import Link from 'next/link'
import {
  ArrowUpRight,
  Axe,
  ClipboardCheck,
  Package,
  Scissors,
  Tag,
  Truck,
  Settings,
  Wallet,
  Box,
  Sliders,
  PackageOpen,
  Warehouse,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getDashboardResumenHoy } from '@/lib/server/dashboard-resumen-hoy'
import { formatNumberChile } from '@/lib/format'

const quickLinks = [
  {
    href: '/dashboard/recepcion',
    title: 'Recepción',
    desc: 'Registro de entrada de trozos',
    icon: ClipboardCheck,
    accent: 'primary' as const,
  },
  {
    href: '/dashboard/descortezado',
    title: 'Descortezado',
    desc: 'Proceso de madera',
    icon: Axe,
    accent: 'muted' as const,
  },
  {
    href: '/dashboard/aserrio/consumo',
    title: 'Aserradero',
    desc: 'Consumo y producción',
    icon: Scissors,
    accent: 'muted' as const,
  },
]

const maestroLinks = [
  { href: '/dashboard/proveedores', title: 'Proveedores y predios', icon: Truck },
  { href: '/dashboard/categorias', title: 'Categorías y subcategorías', icon: Tag },
  { href: '/dashboard/trozos', title: 'Trozos', icon: Box },
  { href: '/dashboard/maquinas', title: 'Máquinas', icon: Settings },
  { href: '/dashboard/centro-costos', title: 'Centros de costo', icon: Wallet },
  { href: '/dashboard/productos', title: 'Productos', icon: Package },
  { href: '/dashboard/proceso-configuraciones', title: 'Config. procesos', icon: Sliders },
]

const accentRing: Record<string, string> = {
  primary: 'bg-primary/10 ring-primary/25 text-primary',
  muted: 'bg-muted ring-border text-foreground',
}

export default async function DashboardHomePage() {
  const hoy = await getDashboardResumenHoy()

  return (
    <div className="flex-1 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">SIGO Madexpo</h1>
        <p className="mt-1 text-muted-foreground">Panel on-premise · datos locales</p>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold tracking-tight">Producción hoy (resumen)</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Vista rápida por sector. <strong className="text-foreground">Inventario</strong> es stock en tabla;
          las <strong className="text-foreground">salidas</strong> son el registro operativo (no reemplazan al ERP).
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Recepción m³ JAS</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {formatNumberChile(hoy.recepcionM3, 2)}
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Descortezado m³</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {formatNumberChile(hoy.descortezadoM3, 3)}
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Aserradero m³ prod.</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {formatNumberChile(hoy.aserrioM3, 2)}
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Re-aserrío m³</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {formatNumberChile(hoy.reaserrioM3, 2)}
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Cámara salida m³</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {formatNumberChile(hoy.camaraSalidasM3, 2)}
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">Remanufactura m³</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {formatNumberChile(hoy.remanufacturaM3, 2)}
            </CardContent>
          </Card>
          <Card className="border shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Warehouse className="h-3.5 w-3.5" />
                Filas inventario
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {hoy.inventarioFilas}
              <Link
                href="/dashboard/inventario"
                className="mt-2 block text-xs font-normal text-primary hover:underline"
              >
                Ver inventario →
              </Link>
            </CardContent>
          </Card>
          <Card className="border border-primary/20 bg-primary/5 shadow-sm">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-primary">
                <PackageOpen className="h-3.5 w-3.5" />
                Paquetes salida (hoy)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-lg font-semibold">
              {hoy.paquetesSalidaHoy}
              <Link
                href="/dashboard/ventas-salidas"
                className="mt-2 block text-xs font-normal text-primary hover:underline"
              >
                Ver salidas →
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <div>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold tracking-tight">
          <ArrowUpRight className="h-5 w-5 text-muted-foreground" />
          Accesos rápidos
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => {
            const Icon = item.icon
            const ring = accentRing[item.accent]
            return (
              <Link key={item.href} href={item.href} className="group block">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-6 text-center shadow-sm transition-all hover:-translate-y-1 hover:border-primary/20 hover:bg-primary/5 hover:shadow-md">
                  <div
                    className={`mb-4 rounded-full p-3 ring-1 transition-transform group-hover:scale-110 ${ring}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-lg font-bold tracking-tight">Maestros</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {maestroLinks.map((m) => {
            const Icon = m.icon
            return (
              <Link key={m.href} href={m.href} className="group block">
                <Card className="h-full border shadow-sm transition-all hover:border-primary/20 hover:shadow-md">
                  <CardHeader className="p-4">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium">
                      <Icon className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                      {m.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 pt-0">
                    <span className="text-xs text-muted-foreground group-hover:text-primary">Abrir →</span>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
