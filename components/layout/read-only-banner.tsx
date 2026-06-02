'use client'

import { useSession } from 'next-auth/react'

export function ReadOnlyBanner() {
  const { data: session, status } = useSession()
  if (status !== 'authenticated') return null
  if (!session.user.isViewer) return null

  return (
    <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-foreground">
      Modo <strong>solo lectura</strong> (rol viewer). Puede consultar pero no crear ni modificar registros.
    </div>
  )
}
