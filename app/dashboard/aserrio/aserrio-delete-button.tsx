'use client'

import { Button } from '@/components/ui/button'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteAserrio } from '@/lib/actions/aserrio'
import { Trash2 } from 'lucide-react'

export function AserrioDeleteButton({ id }: { id: string }) {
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
          title: 'Eliminar registro de aserradero',
          description:
            'Se eliminará el registro y los datos relacionados (consumo o producción). Esta acción no se puede deshacer.',
          action: () => deleteAserrio(id),
        })
      }
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
