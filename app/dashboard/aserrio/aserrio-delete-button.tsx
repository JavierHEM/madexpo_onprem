'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { deleteAserrio } from '@/lib/actions/aserrio'
import { Trash2 } from 'lucide-react'

export function AserrioDeleteButton({ id }: { id: string }) {
  const router = useRouter()
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-destructive"
      onClick={async () => {
        if (!confirm('¿Eliminar registro de aserradero y datos relacionados?')) return
        await deleteAserrio(id)
        router.refresh()
      }}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}
