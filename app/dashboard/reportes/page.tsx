import Link from 'next/link'
import {
  ArrowRight,
  BarChart2,
  ClipboardCheck,
  Clock,
  FileText,
  Gauge,
  Landmark,
  Layers,
  Scissors,
  Settings2,
  Truck,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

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
    href: '/dashboard/reportes/produccion/resumen-maquina',
    title: 'Resumen de producción por máquina',
    description:
      'Totales de aserradero por equipo: registros, piezas producidas, m³ y paquetes generados.',
    icon: Settings2,
  },
  {
    href: '/dashboard/reportes/produccion/consumo-maquina',
    title: 'Consumo y rendimiento por máquina',
    description:
      'Consumo y producción por fecha, máquina, producto y centro de costo, con rendimiento (m³ producidos / consumidos). Excel y PDF.',
    icon: Gauge,
  },
  {
    href: '/dashboard/reportes/produccion/detalle-sector',
    title: 'Detalle de producción por sector',
    description:
      'Producción por sector operativo: aserradero, re-aserrío, cámara de secado y remanufacturas S1/S2.',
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
      'Paradas del sector aserradero: duración, m³ perdidos, motivo y resumen agrupado por máquina.',
    icon: Clock,
  },
]

function ReportSection({
  title,
  description,
  reports,
}: {
  title: string
  description: string
  reports: typeof recepcionReports
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {reports.map((report) => {
          const Icon = report.icon
          return (
            <Link key={report.href} href={report.href} className="group block h-full">
              <Card className="h-full transition-colors hover:border-primary/40 hover:bg-muted/20">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                  <CardTitle className="text-base">{report.title}</CardTitle>
                  <CardDescription>{report.description}</CardDescription>
                </CardHeader>
                <CardContent />
              </Card>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export default function ReportesPage() {
  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Reportes</h1>
        <p className="mt-1 text-muted-foreground">
          Consultas y exportaciones para análisis operativo. Disponible para administradores y consulta.
        </p>
      </header>

      <ReportSection
        title="Recepción de trozos"
        description="Reportes del módulo de recepción de materia prima."
        reports={recepcionReports}
      />

      <ReportSection
        title="Producción — Aserradero"
        description="Reportes de producción y paradas del sector aserradero."
        reports={produccionReports}
      />
    </div>
  )
}
