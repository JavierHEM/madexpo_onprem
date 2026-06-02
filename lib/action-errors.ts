import { Prisma } from '@prisma/client'

export type ActionErrorContext = 'delete' | 'save' | 'generic'

const FALLBACKS: Record<ActionErrorContext, string> = {
  delete: 'No se pudo eliminar el registro. Intente de nuevo.',
  save: 'No se pudo guardar. Verifique los datos e intente de nuevo.',
  generic: 'Ocurrió un error. Intente de nuevo.',
}

/** Mensaje legible para errores de server actions y Prisma. */
export function getActionErrorMessage(
  error: unknown,
  options?: { context?: ActionErrorContext; fallback?: string }
): string {
  const context = options?.context ?? 'generic'
  const fallback = options?.fallback ?? FALLBACKS[context]

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (context === 'delete') {
      if (error.code === 'P2003' || error.code === 'P2014') {
        return 'No se puede eliminar porque hay registros asociados en el sistema.'
      }
      if (error.code === 'P2025') {
        return 'El registro ya no existe o fue eliminado por otro usuario.'
      }
    }
    if (error.code === 'P2002') {
      return 'Ya existe un registro con esos datos.'
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  if (typeof error === 'string' && error.trim()) {
    return error
  }
  return fallback
}

/** Ejecuta una operación y relanza con mensaje amigable. */
export async function withActionErrors<T>(
  context: ActionErrorContext,
  fn: () => Promise<T>
): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    throw new Error(getActionErrorMessage(error, { context }))
  }
}
