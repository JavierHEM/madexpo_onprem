'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function InventarioSearch({
  initialQuery,
  basePath = '/dashboard/inventario/stock-paquetes',
}: {
  initialQuery: string
  basePath?: string
}) {
  const router = useRouter()
  const [q, setQ] = useState(initialQuery)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const t = q.trim()
    if (t) router.push(`${basePath}?q=${encodeURIComponent(t)}`)
    else router.push(basePath)
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-md gap-2">
      <Input
        placeholder="Buscar por código o etiqueta…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="flex-1"
      />
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
    </form>
  )
}
