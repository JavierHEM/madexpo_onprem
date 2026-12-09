import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface BarListItem {
  label: string
  value: number
  /** Texto a la derecha; por defecto, el valor tal cual. */
  display?: ReactNode
}

/** Un solo color por gráfico: el color identifica la serie, nunca la posición (guía dataviz). */
type Tono = 'serie1' | 'serie2' | 'destructive'

const RELLENO: Record<Tono, string> = {
  serie1: 'bg-serie-1',
  serie2: 'bg-serie-2',
  destructive: 'bg-destructive',
}

interface BarListProps {
  items: BarListItem[]
  tone?: Tono
  /** Máximo de filas visibles; el resto se agrupa en "Otros". */
  max?: number
  /** Formato del total agrupado en "Otros". */
  formatOtros?: (n: number) => ReactNode
  /** Valor que representa el 100 % de la barra; por defecto el mayor de la lista. */
  escala?: number
  empty?: ReactNode
  /** Nombre y valor arriba, barra abajo: para paneles angostos o nombres largos. */
  apilado?: boolean
}

/** Barras horizontales livianas (CSS puro, sin librería de gráficos). */
export function BarList({ items, tone = 'serie1', max = 6, formatOtros, escala, empty = 'Sin datos en el período.', apilado = false }: BarListProps) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>

  let filas = items
  if (items.length > max) {
    const resto = items.slice(max - 1)
    const total = resto.reduce((s, i) => s + i.value, 0)
    filas = [
      ...items.slice(0, max - 1),
      { label: `Otros (${resto.length})`, value: total, display: formatOtros ? formatOtros(total) : undefined },
    ]
  }
  const tope = escala ?? Math.max(...filas.map((i) => i.value), 0)

  return (
    <ul className="space-y-2.5">
      {filas.map((item, idx) => {
        const pct = tope > 0 ? Math.max(0, Math.min(100, (item.value / tope) * 100)) : 0
        const relleno = RELLENO[tone]
        const barra = (
          <span className="block h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className={cn('block h-full rounded-full transition-[width] duration-500', relleno)} style={{ width: `${pct}%` }} />
          </span>
        )
        if (apilado) {
          return (
            <li key={`${item.label}-${idx}`} className="space-y-1 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-foreground" title={item.label}>
                  {item.label}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{item.display ?? item.value}</span>
              </div>
              {barra}
            </li>
          )
        }
        return (
          <li key={`${item.label}-${idx}`} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-3 text-sm">
            <span className="truncate text-foreground" title={item.label}>
              {item.label}
            </span>
            {barra}
            <span className="min-w-[4.5rem] text-right tabular-nums text-muted-foreground">{item.display ?? item.value}</span>
          </li>
        )
      })}
    </ul>
  )
}
