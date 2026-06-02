import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'
import { SALIDA_DOC_ESTADO } from '@/lib/salida-constants'

export type SalidasScorecardGlobal = {
  borradores: number
  confirmadas: number
  anuladas: number
  docsConfirmadosHoy: number
  paquetesLineasHoy: number
  docsConfirmadosMes: number
  paquetesLineasMes: number
}

/** KPIs globales del módulo de salidas (hoy / mes / totales). */
export async function getSalidasScorecard(): Promise<SalidasScorecardGlobal> {
  const todayStr = getLocalDateISO()
  const dayStart = new Date(`${todayStr}T00:00:00`)
  const dayEnd = new Date(`${todayStr}T23:59:59.999`)

  const now = new Date()
  const firstDayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const monthStart = new Date(`${firstDayStr}T00:00:00`)

  const [
    borradores,
    confirmadas,
    anuladas,
    docsConfirmadosHoy,
    paquetesLineasHoy,
    docsConfirmadosMes,
    paquetesLineasMes,
  ] = await Promise.all([
    prisma.salidaDocumento.count({ where: { estado: SALIDA_DOC_ESTADO.borrador } }),
    prisma.salidaDocumento.count({ where: { estado: SALIDA_DOC_ESTADO.confirmada } }),
    prisma.salidaDocumento.count({ where: { estado: SALIDA_DOC_ESTADO.anulada } }),
    prisma.salidaDocumento.count({
      where: {
        estado: SALIDA_DOC_ESTADO.confirmada,
        fechaHora: { gte: dayStart, lte: dayEnd },
      },
    }),
    prisma.salidaDocumentoLinea.count({
      where: {
        documento: {
          estado: SALIDA_DOC_ESTADO.confirmada,
          fechaHora: { gte: dayStart, lte: dayEnd },
        },
      },
    }),
    prisma.salidaDocumento.count({
      where: {
        estado: SALIDA_DOC_ESTADO.confirmada,
        fechaHora: { gte: monthStart, lte: dayEnd },
      },
    }),
    prisma.salidaDocumentoLinea.count({
      where: {
        documento: {
          estado: SALIDA_DOC_ESTADO.confirmada,
          fechaHora: { gte: monthStart, lte: dayEnd },
        },
      },
    }),
  ])

  return {
    borradores,
    confirmadas,
    anuladas,
    docsConfirmadosHoy,
    paquetesLineasHoy,
    docsConfirmadosMes,
    paquetesLineasMes,
  }
}
