export function formatNumberChile(value: number | string, decimals?: number): string {
  if (decimals !== undefined) {
    const n = typeof value === 'string' ? parseFloat(value) : value
    if (Number.isNaN(n)) return '0,' + '0'.repeat(decimals)
    return n.toFixed(decimals).replace('.', ',')
  }
  const n = typeof value === 'string' ? parseFloat(value) : value
  if (Number.isNaN(n)) return '0'
  if (Number.isInteger(n)) return String(n)
  const s = n.toFixed(10).replace(/\.?0+$/, '')
  return s.replace('.', ',')
}

/** Turno en aserradero producción (Día / Noche; legado "Tarde" → Noche). */
export function labelTurnoAserraderoProduccion(raw: string | null | undefined): string {
  if (raw == null || String(raw).trim() === '') return '—'
  const t = String(raw).trim().toLowerCase()
  if (t === 'tarde' || t === 'noche') return 'Noche'
  if (t === 'día' || t === 'dia') return 'Día'
  return String(raw).trim()
}
