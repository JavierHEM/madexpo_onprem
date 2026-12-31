/**
 * Formato de números y fechas para pantalla (es-CL: coma decimal, punto de miles).
 * Reglas en docs/GUIA_ESTILO.md, sección 3.
 */

type Valor = number | string | null | undefined

const VACIO = '—'

const formateadores = new Map<number, Intl.NumberFormat>()

function formateador(decimales: number): Intl.NumberFormat {
  let f = formateadores.get(decimales)
  if (!f) {
    f = new Intl.NumberFormat('es-CL', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
      useGrouping: true,
    })
    formateadores.set(decimales, f)
  }
  return f
}

function aNumero(valor: Valor): number | null {
  if (valor === null || valor === undefined) return null
  if (typeof valor === 'string') {
    if (valor.trim() === '') return null
    const n = Number(valor)
    return Number.isFinite(n) ? n : null
  }
  return Number.isFinite(valor) ? valor : null
}

/** Número con `dec` decimales fijos. */
export function fmtNumero(valor: Valor, dec = 0): string {
  const n = aNumero(valor)
  if (n === null) return VACIO
  const f = formateador(dec)
  const texto = f.format(n)
  // Evita "-0,00" cuando el valor redondeado es cero.
  return /^-[0,.]+$/.test(texto) ? f.format(0) : texto
}

/** Un decimal fijo (tarjetas de la página de inicio). */
export const fmt1 = (valor: Valor) => fmtNumero(valor, 1)

/** m³ JAS (recepción, rechazo, liquidación, valorizado): 4 decimales. */
export const fmtM3Jas = (valor: Valor) => fmtNumero(valor, 4)

/** m³ de producción: 3 decimales. */
export const fmtM3 = (valor: Valor) => fmtNumero(valor, 3)

/** Piezas, trozos, registros, paquetes. */
export const fmtEntero = (valor: Valor) => fmtNumero(valor, 0)

/** Pesos chilenos sin decimales: `$1.234.567`, negativo `-$3.000`. */
export function fmtPesos(valor: Valor): string {
  const n = aNumero(valor)
  if (n === null) return VACIO
  const texto = formateador(0).format(Math.abs(n))
  const esCero = /^[0,.]+$/.test(texto)
  return `${n < 0 && !esCero ? '-' : ''}$${texto}`
}

/** Porcentaje desde una fracción (0,763 → `76,3 %`). */
export function fmtPct(fraccion: Valor, dec = 1): string {
  const n = aNumero(fraccion)
  if (n === null) return VACIO
  return `${fmtNumero(n * 100, dec)} %`
}

/**
 * Fecha `dd-mm-aaaa`. Los strings `YYYY-MM-DD` (o ISO) se leen por texto para evitar
 * corrimientos de zona horaria; un `Date` se interpreta en UTC (columnas DATE de Prisma),
 * igual que `formatDateCL`.
 */
export function fmtFecha(fecha: Date | string | null | undefined): string {
  if (!fecha) return VACIO
  let iso: string
  if (typeof fecha === 'string') {
    iso = fecha
  } else {
    if (Number.isNaN(fecha.getTime())) return VACIO
    iso = fecha.toISOString()
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return VACIO
  return `${m[3]}-${m[2]}-${m[1]}`
}

/** Cantidad con su sustantivo en singular o plural: `1 parada`, `3 paradas`. */
export function fmtCantidad(n: number, singular: string, plural: string): string {
  return `${fmtEntero(n)} ${n === 1 ? singular : plural}`
}
