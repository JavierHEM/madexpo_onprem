import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import {
  getStockCanchaKpis,
  rebuildStockCanchaSnapshots,
} from '@/lib/server/stock-cancha'
import { StockCanchaClient } from './stock-cancha-client'

export default async function StockCanchaPage() {
  const existing = await prisma.stockCanchaDiario.count()
  if (existing === 0) {
    await rebuildStockCanchaSnapshots()
  }

  const [kpis, rowsRaw] = await Promise.all([
    getStockCanchaKpis(),
    prisma.stockCanchaDiario.findMany({ orderBy: { fecha: 'desc' } }),
  ])

  const rows = (
    toPlain(rowsRaw) as Array<{
      id: string
      fecha: string
      m3Recepcion: string
      m3Descortezado: string
      m3AserrioConsumo: string
      m3StockCancha: string
    }>
  ).map((r) => ({
    id: String(r.id),
    fecha: String(r.fecha),
    m3Recepcion: String(r.m3Recepcion),
    m3Descortezado: String(r.m3Descortezado),
    m3AserrioConsumo: String(r.m3AserrioConsumo),
    m3StockCancha: String(r.m3StockCancha),
  }))

  return (
    <StockCanchaClient
      rows={rows}
      kpis={{ stockDia: kpis.stockDia, stockMes: kpis.stockMes }}
    />
  )
}
