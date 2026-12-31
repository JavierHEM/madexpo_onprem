import { getStockPlantaForReport } from '@/lib/server/stock-planta-data'
import { StockPlantaReportClient } from './stock-client'

export const dynamic = 'force-dynamic'

export default async function StockPlantaReportPage() {
  const rows = await getStockPlantaForReport()
  return <StockPlantaReportClient rows={rows} />
}
