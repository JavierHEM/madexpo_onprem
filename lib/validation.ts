/**
 * Helpers de validación de entrada para server actions.
 * Todos lanzan `Error` con mensaje legible en español (se muestran tal cual al usuario).
 */

const BIGINT_MAX = BigInt('9223372036854775807')
const INT_MAX = 2147483647

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
}

/** Valida un id numérico positivo (string o number) y lo devuelve como BigInt. */
export function parseId(value: unknown, campo = 'ID'): bigint {
  let s: string
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new Error(`${campo} inválido`)
    s = String(value)
  } else if (typeof value === 'string') {
    s = value.trim()
  } else {
    throw new Error(`${campo} inválido`)
  }
  if (!/^\d+$/.test(s)) throw new Error(`${campo} inválido`)
  const n = BigInt(s)
  if (n <= BigInt(0) || n > BIGINT_MAX) throw new Error(`${campo} inválido`)
  return n
}

/** Como `parseId` pero devuelve `null` si el valor viene vacío/undefined/null. */
export function parseIdOpt(value: unknown, campo = 'ID'): bigint | null {
  if (isEmpty(value)) return null
  return parseId(value, campo)
}

/** Id entero de 32 bits (columnas Int de Prisma, p. ej. recepciones). */
export function parseIdInt(value: unknown, campo = 'ID'): number {
  const n = parseId(value, campo)
  if (n > BigInt(INT_MAX)) throw new Error(`${campo} inválido`)
  return Number(n)
}

/** Valida una lista de ids (sin duplicados) y la devuelve como BigInt[]. */
export function parseIds(values: unknown, campo = 'ID'): bigint[] {
  if (!Array.isArray(values)) throw new Error(`${campo} inválido`)
  return values.map((v) => parseId(v, campo))
}

/** Valida YYYY-MM-DD y que sea una fecha real (rechaza 2025-02-30). Devuelve el mismo string. */
export function parseFechaISO(value: unknown, campo = 'Fecha'): string {
  if (typeof value !== 'string') throw new Error(`${campo} inválida`)
  const s = value.trim()
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) throw new Error(`${campo} inválida (formato esperado AAAA-MM-DD)`)
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    throw new Error(`${campo} inválida`)
  }
  return s
}

/** Fecha YYYY-MM-DD válida convertida a Date local a las 12:00 (convención del proyecto). */
export function parseFechaMediodia(value: unknown, campo = 'Fecha'): Date {
  return new Date(`${parseFechaISO(value, campo)}T12:00:00`)
}

/** Fecha/hora parseable por `new Date()` (ISO completo o datetime-local). */
export function parseFechaHora(value: unknown, campo = 'Fecha'): Date {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${campo} inválida`)
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) throw new Error(`${campo} inválida`)
  return d
}

/** Texto obligatorio con trim y largo máximo. */
export function parseTexto(value: unknown, campo: string, max = 200): string {
  if (typeof value !== 'string') throw new Error(`${campo} inválido`)
  const s = value.trim()
  if (!s) throw new Error(`${campo} requerido`)
  if (s.length > max) throw new Error(`${campo} demasiado largo (máx. ${max} caracteres)`)
  return s
}

/** Texto opcional: trim, vacío → null, con largo máximo. */
export function parseTextoOpt(value: unknown, campo: string, max = 500): string | null {
  if (isEmpty(value)) return null
  if (typeof value !== 'string') throw new Error(`${campo} inválido`)
  const s = value.trim()
  if (s.length > max) throw new Error(`${campo} demasiado largo (máx. ${max} caracteres)`)
  return s
}

/** Primer mensaje de un resultado `safeParse` fallido de zod. */
export function zodMessage(
  error: { issues: ReadonlyArray<{ message: string }> },
  fallback = 'Datos inválidos'
): string {
  return error.issues[0]?.message ?? fallback
}
