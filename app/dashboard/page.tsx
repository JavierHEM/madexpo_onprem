import Link from 'next/link'
import { getServerSession } from 'next-auth'
import {
  Axe,
  BarChart3,
  ChevronRight,
  ClipboardCheck,
  Gauge,
  Hammer,
  PackageOpen,
  Plus,
  QrCode,
  Scissors,
  Settings,
  Slice,
  Timer,
  Trees,
  TriangleAlert,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import { ChartPanel, KpiCard, KpiGrid } from '@/components/app'
import { Button } from '@/components/ui/button'
import { TendenciaInicio } from '@/components/inicio/tendencia-inicio'
import { authOptions } from '@/lib/auth'
import { canSeeNavHref } from '@/lib/permissions'
import { canAccessReportes, isAdminRole, isViewerRole, normalizeRolNombre } from '@/lib/roles'
import { getDashboardResumenHoy } from '@/lib/server/dashboard-resumen-hoy'
import { getDashboardIndicadores } from '@/lib/server/dashboard-indicadores'
import { fmtEntero, fmtFecha, fmtM3, fmtM3Jas, fmtNumero, fmtPct } from '@/lib/formato'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

interface Etapa {
  paso: number
  titulo: string
  href: string
  icon: LucideIcon
  hoy: number
  mes: number
  fmt: (n: number) => string
  unidad: string
}

function EtapaCard({ etapa }: { etapa: Etapa }) {
  const Icon = etapa.icon
  const activa = etapa.hoy > 0
  return (
    <Link
      href={etapa.href}
      className={cn(
        'group flex flex-col rounded-xl border bg-card px-4 py-3 shadow-sm transition-colors',
        'hover:border-primary/40 hover:bg-primary-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        activa ? 'border-primary/30' : 'border-border'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-madera text-[11px] font-bold text-madera-foreground">
            {etapa.paso}
          </span>
          <span className="truncate text-xs font-medium text-muted-foreground">{etapa.titulo}</span>
        </span>
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
      </div>
      <p className={cn('mt-1.5 text-xl font-bold tabular-nums', activa ? 'text-foreground' : 'text-muted-foreground')}>
        {etapa.fmt(etapa.hoy)}
      </p>
      <p className="text-[11px] text-muted-foreground">
        {etapa.unidad} · mes <span className="font-semibold tabular-nums text-foreground">{etapa.fmt(etapa.mes)}</span>
      </p>
    </Link>
  )
}

export default async function DashboardHomePage() {
  const [hoy, ind, session] = await Promise.all([
    getDashboardResumenHoy(),
    getDashboardIndicadores(14),
    getServerSession(authOptions),
  ])
  const rolNombre = session?.user?.rolNombre ?? ''
  const rol = normalizeRolNombre(rolNombre)
  const esAdmin = Boolean(session?.user?.isAdmin) || isAdminRole(rol)
  const perms = session?.user?.permisosVistas ?? []
  const puede = (href: string) => esAdmin || canSeeNavHref(href, perms, rolNombre)
  const soloLectura = isViewerRole(rol)
  const verRecepcion = puede('/dashboard/recepcion')

  const etapas: Etapa[] = [
    { paso: 1, titulo: 'Recepción', href: '/dashboard/recepcion', icon: ClipboardCheck, hoy: hoy.recepcionM3, mes: hoy.mes.recepcionM3, fmt: fmtM3Jas, unidad: 'm³ JAS' },
    { paso: 2, titulo: 'Descortezado', href: '/dashboard/descortezado', icon: Axe, hoy: hoy.descortezadoM3, mes: hoy.mes.descortezadoM3, fmt: fmtM3Jas, unidad: 'm³ JAS' },
    { paso: 3, titulo: 'Aserradero', href: '/dashboard/aserrio/produccion', icon: Slice, hoy: hoy.aserrioM3, mes: hoy.mes.aserrioM3, fmt: fmtM3, unidad: 'm³' },
    { paso: 4, titulo: 'Re-aserrío', href: '/dashboard/reaserrio/produccion', icon: Scissors, hoy: hoy.reaserrioM3, mes: hoy.mes.reaserrioM3, fmt: fmtM3, unidad: 'm³' },
    { paso: 5, titulo: 'Cámara de secado', href: '/dashboard/camara-secado/produccion', icon: Wind, hoy: hoy.camaraSalidasM3, mes: hoy.mes.camaraSalidasM3, fmt: fmtM3, unidad: 'm³ salida' },
    { paso: 6, titulo: 'Remanufactura', href: '/dashboard/remanufacturas/sector/1/produccion', icon: Hammer, hoy: hoy.remanufacturaM3, mes: hoy.mes.remanufacturaM3, fmt: fmtM3, unidad: 'm³ S1+S2' },
  ]
  const etapasVisibles = etapas.filter((e) => puede(e.href))

  const totalRecepcionMes = hoy.mes.recepcionM3 + hoy.mes.recepcionRechazoM3
  const pctRechazo = totalRecepcionMes > 0 ? hoy.mes.recepcionRechazoM3 / totalRecepcionMes : null

  const accesos: { href: string; titulo: string; icon: LucideIcon; visible?: boolean }[] = [
    { href: '/dashboard/recepcion', titulo: 'Recepción', icon: ClipboardCheck },
    { href: '/dashboard/descortezado', titulo: 'Descortezado', icon: Axe },
    { href: '/dashboard/aserrio/produccion', titulo: 'Aserradero', icon: Slice },
    { href: '/dashboard/consulta-qr', titulo: 'Consulta QR', icon: QrCode },
    { href: '/dashboard/ventas-salidas', titulo: 'Salidas', icon: PackageOpen },
    { href: '/dashboard/reportes', titulo: 'Reportes', icon: BarChart3, visible: canAccessReportes(rol) },
    { href: '/dashboard/maestros', titulo: 'Maestros', icon: Settings, visible: esAdmin },
  ]
  const accesosVisibles = accesos.filter((a) => a.visible ?? puede(a.href))

  return (
    <div className="flex-1 space-y-5">
      {etapasVisibles.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Producción de hoy</h2>
            {verRecepcion && !soloLectura ? (
              <Button asChild size="sm">
                <Link href="/dashboard/recepcion/nuevo">
                  <Plus aria-hidden />
                  Nueva recepción
                </Link>
              </Button>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
            {etapasVisibles.map((e) => (
              <EtapaCard key={e.paso} etapa={e} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-foreground">Indicadores del mes</h2>
        <KpiGrid cols={6}>
          <KpiCard
            label="Rendimiento aserradero"
            value={ind.rendimientoMes == null ? '—' : fmtPct(ind.rendimientoMes, 1)}
            icon={Gauge}
            tone="primary"
            hint={`${fmtM3(ind.m3ProducidosMes)} m³ de ${fmtM3Jas(ind.m3ConsumidosMes)} m³ JAS`}
          />
          <KpiCard
            label="Rechazo en recepción"
            value={pctRechazo == null ? '—' : fmtPct(pctRechazo, 1)}
            icon={TriangleAlert}
            tone={pctRechazo != null && pctRechazo > 0.05 ? 'destructive' : 'default'}
            hint={`${fmtM3Jas(hoy.mes.recepcionRechazoM3)} m³ JAS rechazados`}
          />
          <KpiCard
            label="Stock en cancha"
            value={fmtM3Jas(ind.stockCanchaMes)}
            icon={Trees}
            tone="madera"
            hint="m³ JAS sin descortezar (mes)"
          />
          <KpiCard
            label="Tiempos muertos"
            value={`${fmtNumero(ind.horasParadasMes, 1)} h`}
            icon={Timer}
            tone={ind.horasParadasMes > 0 ? 'warning' : 'default'}
            hint={`${fmtEntero(ind.paradasMes)} paradas · ${fmtM3(ind.m3PerdidosMes)} m³ perdidos`}
          />
          <KpiCard
            label="En cámara de secado"
            value={fmtEntero(ind.paquetesEnCamara)}
            icon={Wind}
            hint="Paquetes en proceso ahora"
          />
          <KpiCard
            label="Despachados hoy"
            value={fmtEntero(hoy.paquetesSalidaHoy)}
            icon={PackageOpen}
            hint={
              puede('/dashboard/ventas-salidas') ? (
                <Link href="/dashboard/ventas-salidas" className="text-primary hover:underline">
                  Paquetes · ver salidas →
                </Link>
              ) : (
                'Paquetes'
              )
            }
          />
        </KpiGrid>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className={verRecepcion ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <TendenciaInicio datos={ind.tendencia} />
        </div>

        {verRecepcion ? (
          <ChartPanel title="Últimas recepciones">
            {hoy.ultimasRecepciones.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay recepciones.</p>
            ) : (
              <ul className="divide-y divide-border">
                {hoy.ultimasRecepciones.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground" title={r.proveedor}>
                        {r.proveedor}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Guía {r.numeroGuia} · {fmtFecha(r.fecha)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block font-semibold text-foreground">{fmtM3Jas(r.m3Jas)}</span>
                      <span className="block text-xs text-muted-foreground">m³ JAS</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/dashboard/recepcion"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Ver todas <ChevronRight className="h-3 w-3" aria-hidden />
            </Link>
          </ChartPanel>
        ) : null}
      </div>

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-foreground">Accesos rápidos</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          {accesosVisibles.map((a) => {
            const Icon = a.icon
            return (
              <Link
                key={a.href}
                href={a.href}
                className="group flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="truncate text-sm font-medium text-foreground">{a.titulo}</span>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
