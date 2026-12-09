import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tono = 'default' | 'primary' | 'madera' | 'warning' | 'destructive'

/** Franja lateral de color + valor; el fondo de la tarjeta se mantiene neutro. */
const TONOS: Record<Tono, { franja: string; valor: string; icono: string }> = {
  default: { franja: 'before:bg-primary', valor: 'text-foreground', icono: 'text-muted-foreground' },
  primary: { franja: 'before:bg-primary', valor: 'text-primary', icono: 'text-primary' },
  madera: { franja: 'before:bg-madera', valor: 'text-foreground', icono: 'text-madera' },
  warning: { franja: 'before:bg-warning', valor: 'text-warning', icono: 'text-warning' },
  destructive: { franja: 'before:bg-destructive', valor: 'text-destructive', icono: 'text-destructive' },
}

/** Variación respecto de un período anterior. `bueno` indica si el cambio es favorable (verde) o no (rojo). */
export interface KpiTrend {
  texto: string
  bueno?: boolean | null
  title?: string
}

interface KpiCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  tone?: Tono
  /** Si viene, reemplaza al ícono en la esquina superior derecha. */
  trend?: KpiTrend | null
}

export function KpiCard({ label, value, hint, icon: Icon, tone = 'default', trend }: KpiCardProps) {
  const t = TONOS[tone]
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-border bg-card py-4 pl-5 pr-4 text-card-foreground shadow-sm',
        'before:absolute before:inset-y-0 before:left-0 before:w-1',
        t.franja
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {trend ? (
          <span
            title={trend.title}
            className={cn(
              'shrink-0 text-xs font-semibold tabular-nums',
              trend.bueno == null ? 'text-muted-foreground' : trend.bueno ? 'text-success' : 'text-destructive'
            )}
          >
            {trend.texto}
          </span>
        ) : Icon ? (
          <Icon className={cn('h-4 w-4 shrink-0', t.icono)} aria-hidden />
        ) : null}
      </div>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', t.valor)}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
