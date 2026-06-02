'use client'

import { Button } from '@/components/ui/button'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteDescortezado } from '@/lib/actions/descortezado'
import { Trash2 } from 'lucide-react'

export function DescDeleteButton({ id }: { id: string }) {
  const deleteRecord = useDeleteRecord()

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-destructive"
      title="Eliminar registro"
      onClick={() =>
        void deleteRecord({
          title: 'Eliminar descortezado',
          description:
            'Se eliminará el registro de descortezado y sus detalles. Esta acción no se puede deshacer.',
          action: () => deleteDescortezado(id),
        })
      }
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
