import type { ReactNode } from 'react'

interface FilterBarProps {
  children: ReactNode
  /** Acciones al final de la fila (p. ej. "Limpiar"); se alinean a la derecha. */
  actions?: ReactNode
}

/** Filtros dentro de una tarjeta, con las acciones alineadas a la derecha. */
export function FilterBar({ children, actions }: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card px-4 py-3.5 shadow-sm print:hidden">
      {children}
      {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}
