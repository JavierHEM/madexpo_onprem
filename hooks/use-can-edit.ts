'use client'

import { useSession } from 'next-auth/react'

export function useCanEdit(): boolean {
  const { data } = useSession()
  return data?.user?.canEdit ?? false
}

export function useRolNombre(): string {
  const { data } = useSession()
  return data?.user?.rolNombre ?? ''
}

export function useCanAccessVerInventarioHistorial(): boolean {
  const { data } = useSession()
  return data?.user?.canAccessVerInventario ?? false
}
