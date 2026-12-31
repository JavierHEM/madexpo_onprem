/**
 * Truncado (no redondeo) de m³ a 3 decimales para el informe de guía que se entrega al proveedor.
 * Se trabaja en milésimas enteras para que las sumas de filas truncadas sean exactas.
 */

/** Milésimas enteras truncadas de un valor numérico o Decimal en texto ("2.0005" -> 2000). */
export function truncarMilesimas(valor: number | string | null | undefined): number {
  if (valor === null || valor === undefined || valor === '') return 0
  const n = typeof valor === 'number' ? valor : Number(valor)
  if (!Number.isFinite(n) || n <= 0) return 0
  // toFixed(9) absorbe el ruido de coma flotante (0.1+0.2) y luego se corta sin redondear a 3 decimales.
  const texto = n.toFixed(9)
  const [ent, dec = ''] = texto.split('.')
  return Number(ent) * 1000 + Number(dec.slice(0, 3).padEnd(3, '0'))
}

/** Valor truncado a 3 decimales (número). */
export function truncar3(valor: number | string | null | undefined): number {
  return truncarMilesimas(valor) / 1000
}

/** Suma de valores ya truncados a 3 decimales (suma exacta en milésimas). */
export function sumarTruncados3(valores: Array<number | string | null | undefined>): number {
  return valores.reduce<number>((s, v) => s + truncarMilesimas(v), 0) / 1000
}

/** Formato es-CL con 3 decimales fijos de un valor ya truncado (no vuelve a redondear). */
export function fmtM3Truncado(valor: number | string | null | undefined): string {
  return truncar3(valor).toLocaleString('es-CL', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}
