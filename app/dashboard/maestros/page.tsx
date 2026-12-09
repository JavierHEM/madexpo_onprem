import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/app'
import { maestrosGrupos } from '@/components/layout/menu-config'
import { fmtEntero } from '@/lib/formato'

export const dynamic = 'force-dynamic'

function plural(n: number, uno: string, varios: string) {
  return `${fmtEntero(n)} ${n === 1 ? uno : varios}`
}

/** Conteo que se muestra en cada botón, por ruta del maestro. */
async function conteos(): Promise<Record<string, string>> {
  const [
    proveedores,
    predios,
    trozos,
    maquinas,
    centros,
    configuraciones,
    tiempos,
    mermas,
    productos,
    categorias,
    subcategorias,
    sectores,
    usuarios,
  ] = await Promise.all([
    prisma.proveedor.count(),
    prisma.predio.count(),
    prisma.trozo.count(),
    prisma.maquina.count(),
    prisma.centroCosto.count(),
    prisma.procesoConfiguracion.count(),
    prisma.tiempoMuerto.count(),
    prisma.merma.count(),
    prisma.producto.count(),
    prisma.categoria.count(),
    prisma.subcategoria.count(),
    prisma.inventarioSector.count(),
    prisma.usuario.count(),
  ])
  return {
    '/dashboard/proveedores': `${plural(proveedores, 'proveedor', 'proveedores')} · ${plural(predios, 'predio', 'predios')}`,
    '/dashboard/trozos': plural(trozos, 'medida', 'medidas'),
    '/dashboard/maquinas': plural(maquinas, 'máquina', 'máquinas'),
    '/dashboard/centro-costos': plural(centros, 'centro', 'centros'),
    '/dashboard/proceso-configuraciones': plural(configuraciones, 'configuración', 'configuraciones'),
    '/dashboard/tiempos-muertos': plural(tiempos, 'registro', 'registros'),
    '/dashboard/mermas': plural(mermas, 'registro', 'registros'),
    '/dashboard/productos': plural(productos, 'producto', 'productos'),
    '/dashboard/categorias': `${plural(categorias, 'categoría', 'categorías')} · ${plural(subcategorias, 'subcategoría', 'subcategorías')}`,
    '/dashboard/inventario/sectores': plural(sectores, 'sector', 'sectores'),
    '/dashboard/usuarios': plural(usuarios, 'usuario', 'usuarios'),
  }
}

export default async function MaestrosPage() {
  const totales = await conteos()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maestros"
        description="Datos base del sistema: proveedores, equipos, productos y accesos. Solo administradores."
      />

      {maestrosGrupos.map((grupo) => (
        <section key={grupo.id} className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{grupo.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {grupo.items.map((m) => {
              const Icon = m.icon
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{m.title}</span>
                    <span className="block truncate text-xs text-muted-foreground" title={m.descripcion}>
                      {m.descripcion}
                    </span>
                    {totales[m.href] ? (
                      <span className="mt-1 inline-block text-xs font-medium tabular-nums text-madera">{totales[m.href]}</span>
                    ) : null}
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden
                  />
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
