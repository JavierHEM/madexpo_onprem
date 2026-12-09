'use client'

import { RowActions } from '@/components/app'
import { deleteSalidaDraft } from '@/lib/actions/salida-documentos'
import { SALIDA_DOC_ESTADO } from '@/lib/salida-constants'
import { useCanEdit } from '@/hooks/use-can-edit'
import { useConfirmAction } from '@/hooks/use-delete-record'
import { useRouter } from 'next/navigation'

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
    <RowActions
      viewHref={base}
      editHref={esBorrador && canEdit ? base : undefined}
      onDelete={esBorrador && canEdit ? () => void eliminarBorrador() : undefined}
    />
  )
}
