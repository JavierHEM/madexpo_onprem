import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface ChartPanelProps {
  title: string
  description?: ReactNode
  children: ReactNode
  className?: string
}

/** Tarjeta para gráficos y resúmenes bajo la tabla. */
export function ChartPanel({ title, description, children, className }: ChartPanelProps) {
  return (
    <section className={cn('rounded-xl border border-border bg-card p-4 shadow-sm print:hidden', className)}>
      <header className="mb-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      </header>
      {children}
    </section>
  )
}
