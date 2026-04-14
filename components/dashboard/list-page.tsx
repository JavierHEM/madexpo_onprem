import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function ListPageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
    </div>
  )
}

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
    <Card className={cn('border shadow-sm', className)}>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          {Icon && <Icon className="h-5 w-5 text-muted-foreground" />}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 sm:px-6">{children}</CardContent>
    </Card>
  )
}

/** Cabecera de tabla alineada al estilo SIGO (supabase): fondo muted, texto en mayúsculas. */
export function masterTableHeaderProps() {
  return {
    className: 'bg-muted/80 hover:bg-muted/80 [&_th]:font-semibold [&_th]:uppercase [&_th]:text-xs [&_th]:text-muted-foreground',
  } as const
}
