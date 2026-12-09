import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Tono = 'success' | 'warning' | 'destructive' | 'info' | 'madera' | 'neutral'

const TONOS: Record<Tono, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  destructive: 'bg-destructive/10 text-destructive',
  info: 'bg-info/10 text-info',
  madera: 'bg-madera-soft text-madera',
  neutral: 'bg-muted text-muted-foreground',
}

/** Etiqueta de estado con punto de color. */
export function Chip({ children, tone = 'neutral', className }: { children: ReactNode; tone?: Tono; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
        'before:h-1.5 before:w-1.5 before:rounded-full before:bg-current',
        TONOS[tone],
        className
      )}
    >
      {children}
    </span>
  )
}
