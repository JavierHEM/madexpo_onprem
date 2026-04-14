'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { deleteRecepcion } from '@/lib/actions/recepciones'
import { Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function RecepcionDeleteButton({ id, className }: { id: string; className?: string }) {
  const router = useRouter()
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={cn(
        'h-8 w-8 shrink-0 border-red-600/50 text-red-600 hover:bg-red-500/10 dark:text-red-400',
        className
      )}
      title="Eliminar"
      onClick={async () => {
        if (!confirm('¿Eliminar recepción y sus detalles?')) return
        await deleteRecepcion(id)
        router.refresh()
      }}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
