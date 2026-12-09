import Link from 'next/link'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface RowActionsProps {
  onView?: () => void
  onEdit?: () => void
  onDelete?: () => void
  viewHref?: string
  editHref?: string
}

const BASE = 'h-8 w-8'
const INFO = `${BASE} text-info hover:bg-info/10 hover:text-info`
const PELIGRO = `${BASE} text-destructive hover:bg-destructive/10 hover:text-destructive`

export function RowActions({ onView, onEdit, onDelete, viewHref, editHref }: RowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-1 print:hidden">
      {viewHref ? (
        <Button variant="ghost" size="icon" className={INFO} aria-label="Ver" title="Ver" asChild>
          <Link href={viewHref}>
            <Eye />
          </Link>
        </Button>
      ) : onView ? (
        <Button type="button" variant="ghost" size="icon" className={INFO} aria-label="Ver" title="Ver" onClick={onView}>
          <Eye />
        </Button>
      ) : null}
      {editHref ? (
        <Button variant="ghost" size="icon" className={INFO} aria-label="Editar" title="Editar" asChild>
          <Link href={editHref}>
            <Pencil />
          </Link>
        </Button>
      ) : onEdit ? (
        <Button type="button" variant="ghost" size="icon" className={INFO} aria-label="Editar" title="Editar" onClick={onEdit}>
          <Pencil />
        </Button>
      ) : null}
      {onDelete ? (
        <Button type="button" variant="ghost" size="icon" className={PELIGRO} aria-label="Eliminar" title="Eliminar" onClick={onDelete}>
          <Trash2 />
        </Button>
      ) : null}
    </div>
  )
}
