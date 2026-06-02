'use client'

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { AlertTriangle } from 'lucide-react'

export type ConfirmVariant = 'destructive' | 'default' | 'warning'

export type ConfirmOptions = {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: ConfirmVariant
}

type ConfirmContextValue = {
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolveRef = useRef<((value: boolean) => void) | null>(null)

  const confirm = useCallback((opts: ConfirmOptions) => {
    setOptions(opts)
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve
    })
  }, [])

  function finish(result: boolean) {
    setOpen(false)
    resolveRef.current?.(result)
    resolveRef.current = null
  }

  const variant = options?.variant ?? 'destructive'
  const isDestructive = variant === 'destructive'
  const isWarning = variant === 'warning'

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) finish(false)
        }}
      >
        <DialogContent className="sm:max-w-md [&>button]:hidden">
          {options && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-3">
                  {isWarning && (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-5 w-5" />
                    </span>
                  )}
                  <div className="space-y-2 text-left">
                    <DialogTitle>{options.title}</DialogTitle>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {options.description}
                    </p>
                  </div>
                </div>
              </DialogHeader>
              <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => finish(false)}>
                  {options.cancelLabel ?? 'Cancelar'}
                </Button>
                <Button
                  type="button"
                  variant={isDestructive ? 'destructive' : 'default'}
                  className={cn(isWarning && 'bg-amber-600 text-white hover:bg-amber-700')}
                  onClick={() => finish(true)}
                >
                  {options.confirmLabel ?? (isDestructive ? 'Eliminar' : 'Confirmar')}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmContextValue['confirm'] {
  const ctx = useContext(ConfirmContext)
  if (!ctx) {
    throw new Error('useConfirm debe usarse dentro de ConfirmProvider')
  }
  return ctx.confirm
}
