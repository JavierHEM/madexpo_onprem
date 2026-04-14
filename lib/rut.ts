/**
 * Normaliza RUT chileno a forma "12345678-9" (sin puntos, K mayúscula).
 */
export function normalizeRut(input: string): string {
  const cleaned = input.replace(/\./g, '').replace(/\s/g, '').toUpperCase()
  if (!cleaned) return ''
  const parts = cleaned.split('-')
  if (parts.length < 2) {
    const body = cleaned.replace(/[^0-9K]/g, '')
    if (body.length < 2) return ''
    const dv = body.slice(-1)
    const num = body.slice(0, -1)
    return `${num}-${dv}`
  }
  const body = parts[0].replace(/\D/g, '')
  const dv = parts[parts.length - 1].replace(/[^0-9K]/gi, '').toUpperCase()
  if (!body || !dv) return ''
  return `${body}-${dv}`
}

/** Dígito verificador esperado para el cuerpo numérico del RUT (sin DV). */
export function computeRutVerifier(body: string): string {
  let sum = 0
  let mult = 2
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]!, 10) * mult
    mult = mult === 7 ? 2 : mult + 1
  }
  const remainder = 11 - (sum % 11)
  if (remainder === 11) return '0'
  if (remainder === 10) return 'K'
  return String(remainder)
}

/**
 * Valida formato y dígito verificador del RUT (después de normalizar).
 */
export function validateRut(rut: string): boolean {
  const n = normalizeRut(rut)
  const [body, dv] = n.split('-')
  if (!body || !dv) return false
  if (!/^\d{7,8}$/.test(body)) return false
  if (!/^[\dK]$/.test(dv)) return false
  return computeRutVerifier(body) === dv
}
