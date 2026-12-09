import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface TableShellProps {
  children: ReactNode
  className?: string
  /** Título opcional sobre la tabla (p. ej. "Guías del período"). */
  title?: ReactNode
  /** Contenido a la derecha del título (chip con conteo, acciones). */
  meta?: ReactNode
}

/** Contenedor de tabla: tarjeta con cabecera opcional, scroll horizontal y encabezados con fondo `muted`. */
export function TableShell({ children, className, title, meta }: TableShellProps) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-border bg-card shadow-sm', className)}>
      {title || meta ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          {title ? <h2 className="text-sm font-semibold text-foreground">{title}</h2> : <span />}
          {meta ? <div className="flex items-center gap-2">{meta}</div> : null}
        </div>
      ) : null}
      <div
        className={cn(
          'overflow-x-auto',
          '[&_thead_tr]:border-border [&_thead_tr]:bg-muted [&_thead_tr]:hover:bg-muted',
          '[&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:text-muted-foreground',
          '[&_tbody_tr:hover]:bg-primary-soft/50'
        )}
      >
        {children}
      </div>
    </div>
  )
}
