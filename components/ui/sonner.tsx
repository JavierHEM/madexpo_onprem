'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner } from 'sonner'

/** Toasts alineados al tema claro/oscuro del panel. */
export function Toaster() {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="top-center"
      richColors
      closeButton
      duration={5000}
      toastOptions={{
        classNames: {
          toast:
            'group border border-border bg-card text-card-foreground shadow-lg backdrop-blur-sm dark:bg-card',
          title: 'text-sm font-medium text-foreground',
          description: 'text-sm text-muted-foreground',
          error: 'border-destructive/30',
          success: 'border-primary/30',
        },
      }}
    />
  )
}
