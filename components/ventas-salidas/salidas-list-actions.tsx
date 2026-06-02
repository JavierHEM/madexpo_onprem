'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { deleteSalidaDraft } from '@/lib/actions/salida-documentos'
import { SALIDA_DOC_ESTADO } from '@/lib/salida-constants'
import { useCanEdit } from '@/hooks/use-can-edit'
import { useConfirmAction } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'
import { Eye, Pencil, Trash2 } from 'lucide-react'

type Props = {
  id: string
  estado: string
  cliente: string
}

export function SalidasListActions({ id, estado, cliente }: Props) {
  const canEdit = useCanEdit()
  const confirmAction = useConfirmAction()
  const router = useRouter()
  const base = `/dashboard/ventas-salidas/${id}`
  const esBorrador = estado === SALIDA_DOC_ESTADO.borrador

  async function eliminarBorrador() {
    await confirmAction({
      title: 'Eliminar borrador',
      description: `Se eliminará el borrador de salida${cliente ? ` («${cliente}»)` : ''} y todas sus líneas. Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      variant: 'destructive',
      action: () => deleteSalidaDraft(id),
      successMessage: 'Borrador eliminado.',
      onSuccess: () => {
        router.refresh()
      },
    })
  }

  return (
    <div className="inline-flex flex-nowrap items-center justify-end gap-1">
      <Button variant="outline" size="sm" className="h-7 shrink-0 gap-1 px-2 text-xs" asChild>
        <Link href={base}>
          <Eye className="h-3.5 w-3.5" />
          Ver
        </Link>
      </Button>
      {esBorrador && canEdit ? (
        <>
          <Button variant="outline" size="sm" className="h-7 shrink-0 gap-1 px-2 text-xs" asChild>
            <Link href={base}>
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 shrink-0 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => void eliminarBorrador()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar
          </Button>
        </>
      ) : null}
    </div>
  )
}
