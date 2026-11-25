import { Prisma } from '@prisma/client'

export type ActionErrorContext = 'delete' | 'save' | 'generic'

const FALLBACKS: Record<ActionErrorContext, string> = {
  delete: 'No se pudo eliminar el registro. Intente de nuevo.',
  save: 'No se pudo guardar. Verifique los datos e intente de nuevo.',
  generic: 'Ocurrió un error. Intente de nuevo.',
}

const MSG_DB_CONNECTION =
  'No se pudo conectar con la base de datos. Intente de nuevo en unos segundos.'

function logUnexpected(error: unknown, context: ActionErrorContext) {
  // Solo el detalle técnico va al log del servidor; nunca al usuario.
  console.error(`[action-error:${context}]`, error)
}

/** Traduce un error conocido de Prisma a un mensaje en español. */
function messageForPrismaKnown(
  error: Prisma.PrismaClientKnownRequestError,
  context: ActionErrorContext,
  fallback: string
): string {
  switch (error.code) {
    case 'P2002':
      return 'Ya existe un registro con esos datos.'
    case 'P2003':
    case 'P2014':
      return context === 'delete'
        ? 'No se puede eliminar porque hay registros asociados en el sistema.'
        : 'El dato hace referencia a un registro que no existe o que está en uso.'
    case 'P2025':
      return context === 'delete'
        ? 'El registro ya no existe o fue eliminado por otro usuario.'
        : 'El registro no existe o fue eliminado por otro usuario.'
    case 'P2000':
      return 'Uno de los valores ingresados es demasiado largo.'
    case 'P2011':
    case 'P2012':
      return 'Falta un dato obligatorio.'
    case 'P2034':
      return 'Otro usuario modificó los mismos datos al mismo tiempo. Intente de nuevo.'
    case 'P2024':
    case 'P1001':
    case 'P1002':
    case 'P1008':
    case 'P1017':
      return MSG_DB_CONNECTION
    default:
      return fallback
  }
}

function isNextControlFlowError(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest
  return typeof digest === 'string' && digest.startsWith('NEXT_')
}

/**
 * Errores "de negocio" son `Error` planos lanzados a propósito por las actions
 * (p. ej. `throw new Error('Algún paquete no existe')`). Los errores del runtime
 * (SyntaxError por BigInt inválido, TypeError, etc.) y los de Prisma se consideran
 * inesperados y se traducen a un mensaje genérico.
 */
function isRuntimeBug(error: Error): boolean {
  return (
    error instanceof SyntaxError ||
    error instanceof TypeError ||
    error instanceof RangeError ||
    error instanceof ReferenceError ||
    error instanceof EvalError ||
    error instanceof URIError
  )
}

/** Mensaje legible para errores de server actions y Prisma. */
export function getActionErrorMessage(
  error: unknown,
  options?: { context?: ActionErrorContext; fallback?: string }
): string {
  const context = options?.context ?? 'generic'
  const fallback = options?.fallback ?? FALLBACKS[context]

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    logUnexpected(error, context)
    return messageForPrismaKnown(error, context, fallback)
  }

  if (
    error instanceof Prisma.PrismaClientValidationError ||
    error instanceof Prisma.PrismaClientUnknownRequestError ||
    error instanceof Prisma.PrismaClientRustPanicError
  ) {
    logUnexpected(error, context)
    return fallback
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    logUnexpected(error, context)
    return MSG_DB_CONNECTION
  }

  if (error instanceof Error) {
    if (isRuntimeBug(error)) {
      logUnexpected(error, context)
      return fallback
    }
    if (error.message.trim()) return error.message
    logUnexpected(error, context)
    return fallback
  }

  if (typeof error === 'string' && error.trim()) {
    return error
  }

  logUnexpected(error, context)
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
    if (isNextControlFlowError(error)) throw error
    throw new Error(getActionErrorMessage(error, { context }))
  }
}
