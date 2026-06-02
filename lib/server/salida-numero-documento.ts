import type { Prisma } from '@prisma/client'

/** Ej. SAL-2026-00001 (secuencia por año calendario de la fecha del documento). */
export function formatSalidaNumeroDocumento(year: number, secuencia: number): string {
  return `SAL-${year}-${String(secuencia).padStart(5, '0')}`
}

export async function allocNextSalidaNumeroDocumento(
  tx: Prisma.TransactionClient,
  fechaReferencia: Date
): Promise<string> {
  const year = fechaReferencia.getFullYear()
  const prefix = `SAL-${year}-`

  const last = await tx.salidaDocumento.findFirst({
    where: { numeroDocumento: { startsWith: prefix } },
    orderBy: { numeroDocumento: 'desc' },
    select: { numeroDocumento: true },
  })

  let next = 1
  if (last?.numeroDocumento) {
    const suffix = last.numeroDocumento.slice(prefix.length)
    const parsed = parseInt(suffix, 10)
    if (Number.isFinite(parsed) && parsed >= 0) next = parsed + 1
  }

  return formatSalidaNumeroDocumento(year, next)
}
