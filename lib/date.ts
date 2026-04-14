export function getLocalDateISO(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().split('T')[0]!
}

export function formatDateCL(date: string | Date | null | undefined): string {
  if (!date) return '—'
  const s = typeof date === 'string' ? date : date.toISOString().split('T')[0]!
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number)
    return new Date(y!, m! - 1, d!).toLocaleDateString('es-CL')
  }
  return new Date(date).toLocaleDateString('es-CL')
}

/** Fecha y hora para listados (ISO o Date). */
export function formatDateTimeCL(date: string | Date | null | undefined): string {
  if (!date) return '—'
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}

/** Valor para input datetime-local desde ISO. */
export function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Valor por defecto para nuevo registro (fecha/hora actual local). */
export function nowDateTimeLocalValue(): string {
  return toDateTimeLocalValue(new Date().toISOString())
}

/** Fecha/hora para etiqueta Madexpo: `YYYY-MM-DD HH:mm:ss` (hora local del paquete si existe). */
export function formatEtiquetaProduccionTimestamp(
  fecha: string | Date | null | undefined,
  hora: string | Date | null | undefined
): string {
  if (!fecha) return '—'
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  let hh = d.getHours()
  let mm = d.getMinutes()
  let ss = d.getSeconds()
  if (hora) {
    const t = typeof hora === 'string' ? new Date(hora) : hora
    if (!Number.isNaN(t.getTime())) {
      hh = t.getUTCHours()
      mm = t.getUTCMinutes()
      ss = t.getUTCSeconds()
    }
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(hh)}:${pad(mm)}:${pad(ss)}`
}
