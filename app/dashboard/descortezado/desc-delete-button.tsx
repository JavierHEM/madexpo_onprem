'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { deleteDescortezado } from '@/lib/actions/descortezado'
import { Trash2 } from 'lucide-react'

export function DescDeleteButton({ id }: { id: string }) {
  const router = useRouter()
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-destructive"
      onClick={async () => {
        if (!confirm('¿Eliminar registro de descortezado?')) return
        await deleteDescortezado(id)
        router.refresh()
      }}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
