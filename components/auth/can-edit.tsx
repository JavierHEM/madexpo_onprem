'use client'

import { useCanEdit } from '@/hooks/use-can-edit'

export function CanEdit({
  children,
  fallback = null,
}: {
  children: React.ReactNode
  fallback?: React.ReactNode
}) {
  const canEdit = useCanEdit()
  if (!canEdit) return <>{fallback}</>
  return <>{children}</>
}
