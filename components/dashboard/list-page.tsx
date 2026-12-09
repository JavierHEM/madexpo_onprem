import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { PageHeader, TableShell } from '@/components/app'
import { cn } from '@/lib/utils'

/** Encabezado de página de maestros. Usa `PageHeader` (guía de estilo, sección 4). */
export function ListPageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return <PageHeader title={title} description={subtitle} />
}

/** Sección de listado: título de sección (`text-lg font-semibold`) y tabla dentro de `TableShell`. */
export function MasterListCard({
  title,
  icon: Icon,
  children,
  className,
}: {
  title: string
  icon?: LucideIcon
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('space-y-3', className)}>
      <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
        {Icon ? <Icon className="h-5 w-5 text-muted-foreground" aria-hidden /> : null}
        {title}
      </h2>
      <TableShell>{children}</TableShell>
    </section>
  )
}

/**
 * Obsoleta: `TableShell` ya estiliza la cabecera de la tabla.
 * Se mantiene para no romper pantallas que aún la reciben (p. ej. proveedores).
 */
export function masterTableHeaderProps() {
  return {} as const
}
