import Link from 'next/link'
import {
  BarChart2,
  Boxes,
  ChevronRight,
  Factory,
  ClipboardCheck,
  Clock,
  FileText,
  Gauge,
  Landmark,
  Layers,
  Scissors,
  Settings2,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import { getServerSession } from 'next-auth'
import { Chip, PageHeader } from '@/components/app'
import { authOptions } from '@/lib/auth'
import { canAccessReportes } from '@/lib/roles'

const recepcionReports = [
  {
    href: '/dashboard/reportes/recepcion/detalle-trozos',
    title: 'Detalle de recepción de trozos',
    description: 'Informe por guía con detalle por medida y trozo. Exportación Excel e impresión.',
    icon: FileText,
  },
  {
    href: '/dashboard/reportes/recepcion/resumen-mensual',
    title: 'Resumen de recepción mensual',
    description:
      'Vista compacta por proveedor (sin predio): nombre, RUT, Mts³ JAS y diámetro medio (moda).',
    icon: BarChart2,
  },
  {
    href: '/dashboard/reportes/recepcion/mensual-proveedor',
    title: 'Recepción mensual por proveedor',
    description:
      'Detalle por proveedor y predio: RUT, cantidad, Mts³ JAS, media, diámetro moda y tipo de madera.',
    icon: ClipboardCheck,
  },
  {
    href: '/dashboard/reportes/recepcion/detalle-proveedor',
    title: 'Detalle de recepción por proveedor',
    description:
      'Guías del proveedor seleccionado: documento, fecha, predio, cantidad, Mts³ JAS, media y diámetro moda.',
    icon: Truck,
  },
  {
    href: '/dashboard/reportes/recepcion/valorizado',
    title: 'Valorizado de recepción',
    description:
      'Factura estimada del mes: m³ JAS por el precio pactado del proveedor, más flete, bono y extras de cada guía.',
    icon: Landmark,
  },
]

const produccionReports = [
  {
    href: '/dashboard/reportes/produccion/stock',
    title: 'Stock en planta',
    description:
      'Paquetes producidos que siguen activos (no consumidos ni despachados), por proceso, producto y centro de costo. Incluye cámara de secado.',
    icon: Boxes,
  },
  {
    href: '/dashboard/reportes/produccion/resumen-maquina',
    title: 'Resumen de producción por máquina',
    description:
      'Totales por equipo en todas las áreas: registros, piezas, m³ y paquetes. Filtro por proceso y por una, varias o todas las máquinas.',
    icon: Settings2,
  },
  {
    href: '/dashboard/reportes/produccion/consumo-maquina',
    title: 'Consumo y rendimiento por máquina',
    description:
      'Consumo y producción por fecha, máquina, producto y centro de costo, con rendimiento (m³ producidos / consumidos). Filtro por una, varias o todas las máquinas.',
    icon: Gauge,
  },
  {
    href: '/dashboard/reportes/produccion/detalle-sector',
    title: 'Detalle de producción por sector',
    description:
      'Registro a registro de todas las áreas, con filtro por sector y por una, varias o todas las máquinas.',
    icon: Layers,
  },
  {
    href: '/dashboard/reportes/produccion/detalle-aserradero',
    title: 'Detalle de producción en aserradero',
    description:
      'Registro a registro del aserradero: fecha, turno, máquina, producto, piezas, m³ y QR.',
    icon: Scissors,
  },
  {
    href: '/dashboard/reportes/produccion/tiempos-muertos',
    title: 'Tiempos muertos',
    description:
      'Paradas de todas las áreas: duración, m³ perdidos y motivo. Filtro por sector y por una, varias o todas las máquinas.',
    icon: Clock,
  },
]

type Reporte = (typeof recepcionReports)[number]

function ReportSection({
  title,
  description,
  icon: IconoSeccion,
  reports,
}: {
  title: string
  description: string
  icon: LucideIcon
  reports: Reporte[]
}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <IconoSeccion className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="truncate text-xs text-muted-foreground">{description}</p>
        </div>
        <Chip tone="madera">{reports.length} reportes</Chip>
      </header>
      <ul className="divide-y divide-border">
        {reports.map((report) => {
          const Icon = report.icon
          return (
            <li key={report.href}>
              <Link
                href={report.href}
                className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-primary-soft/50 focus-visible:bg-primary-soft/50 focus-visible:outline-none"
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground group-hover:text-primary">{report.title}</p>
                  <p className="line-clamp-1 text-xs text-muted-foreground" title={report.description}>
                    {report.description}
                  </p>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default async function ReportesPage() {
  const session = await getServerSession(authOptions)
  const verTodo = canAccessReportes(session?.user?.rolNombre ?? '')
  // El operador solo ve los reportes de recepción sin precios (sin valorizado).
  const recepcion = verTodo
    ? recepcionReports
    : recepcionReports.filter((r) => !r.href.endsWith('/valorizado'))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reportes"
        description="Consultas y exportaciones para análisis operativo. Disponible para administradores, consulta y operadores (solo recepción)."
      />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ReportSection
          title="Recepción de trozos"
          description="Ingreso de materia prima por guía, proveedor y predio."
          icon={Truck}
          reports={recepcion}
        />
        {verTodo && (
          <ReportSection
            title="Producción"
            description="Producción, rendimiento y paradas por máquina, de todas las áreas."
            icon={Factory}
            reports={produccionReports}
          />
        )}
      </div>
    </div>
  )
}
