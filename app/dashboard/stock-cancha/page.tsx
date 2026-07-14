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
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Stock en Cancha</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Diferencia automática entre m³ JAS recepcionados y m³ ingresados a descortezado. Solo consulta; se
          actualiza al registrar recepción o descortezado. El consumo de aserradero se muestra como referencia y no
          entra en el cálculo.
        </p>
      </header>

      <StockCanchaClient
        rows={rows}
        kpis={{ stockDia: kpis.stockDia, stockMes: kpis.stockMes }}
      />
    </div>
  )
}
