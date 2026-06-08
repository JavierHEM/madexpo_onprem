import { getTiemposMuertosAserraderoForReport } from '@/lib/server/aserrio-report-data'
import { TiemposMuertosReportClient } from './tiempos-muertos-client'

export default async function TiemposMuertosReportPage() {
  const rows = await getTiemposMuertosAserraderoForReport()
  return <TiemposMuertosReportClient rows={rows} />
}
