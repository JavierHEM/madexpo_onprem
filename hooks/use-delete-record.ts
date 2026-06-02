'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useConfirm } from '@/components/confirm/confirm-provider'
import { getActionErrorMessage } from '@/lib/action-errors'

export type DeleteRecordOptions = {
  title?: string
  description: string
  confirmLabel?: string
  action: () => Promise<void>
  successMessage?: string
  onSuccess?: () => void
}

export function useDeleteRecord() {
  const confirm = useConfirm()
  const router = useRouter()

  return useCallback(
    async ({
      title = 'Confirmar eliminación',
      description,
      confirmLabel = 'Eliminar',
      action,
      successMessage = 'Registro eliminado correctamente.',
      onSuccess,
    }: DeleteRecordOptions) => {
      const ok = await confirm({
        title,
        description,
        confirmLabel,
        cancelLabel: 'Cancelar',
        variant: 'destructive',
      })
      if (!ok) return false

      try {
        await action()
        toast.success(successMessage)
        if (onSuccess) onSuccess()
        else router.refresh()
        return true
      } catch (error) {
        toast.error(getActionErrorMessage(error, { context: 'delete' }))
        return false
      }
    },
    [confirm, router]
  )
}

export function useConfirmAction() {
  const confirm = useConfirm()
  const router = useRouter()

  return useCallback(
    async ({
      title,
      description,
      confirmLabel = 'Confirmar',
      variant = 'default',
      action,
      successMessage,
      onSuccess,
    }: {
      title: string
      description: string
      confirmLabel?: string
      variant?: 'destructive' | 'default' | 'warning'
      action: () => Promise<void>
      successMessage?: string
      onSuccess?: () => void
    }) => {
      const ok = await confirm({
        title,
        description,
        confirmLabel,
        cancelLabel: 'Cancelar',
        variant,
      })
      if (!ok) return false

      try {
        await action()
        if (successMessage) toast.success(successMessage)
        if (onSuccess) onSuccess()
        else router.refresh()
        return true
      } catch (error) {
        toast.error(getActionErrorMessage(error, { context: 'generic' }))
        return false
      }
    },
    [confirm, router]
  )
}
