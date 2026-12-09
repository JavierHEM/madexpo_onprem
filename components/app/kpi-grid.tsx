import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const COLUMNAS = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-3 xl:grid-cols-5',
  6: 'lg:grid-cols-3 2xl:grid-cols-6',
} as const

interface KpiGridProps {
  children: ReactNode
  cols?: 2 | 3 | 4 | 5 | 6
}

export function KpiGrid({ children, cols = 4 }: KpiGridProps) {
  return <div className={cn('grid gap-4 sm:grid-cols-2', COLUMNAS[cols])}>{children}</div>
}
