'use client'

import { useCallback } from 'react'
import { useDeleteRecord } from '@/hooks/use-delete-record'
import { deleteRecepcion } from '@/lib/actions/recepciones'

/** Devuelve la acción de eliminar una recepción (con confirmación), para usar en `RowActions`. */
export function useEliminarRecepcion() {
  const deleteRecord = useDeleteRecord()

  return useCallback(
    (id: string) =>
      void deleteRecord({
        title: 'Eliminar recepción',
        description: 'Se eliminará la recepción y todos sus detalles. Esta acción no se puede deshacer.',
        action: () => deleteRecepcion(id),
      }),
    [deleteRecord]
  )
}
