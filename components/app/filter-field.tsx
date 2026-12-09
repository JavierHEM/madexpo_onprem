import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

interface FilterFieldProps {
  label: string
  htmlFor: string
  children: ReactNode
}

export function FilterField({ label, htmlFor, children }: FilterFieldProps) {
  return (
    <div className="min-w-[10rem] flex-1 space-y-1 sm:flex-none">
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}
