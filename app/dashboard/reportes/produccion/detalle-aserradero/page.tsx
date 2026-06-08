import { getAserrioProduccionForReport } from '@/lib/server/aserrio-report-data'
import { DetalleAserraderoReportClient } from './detalle-aserradero-client'

export default async function DetalleAserraderoReportPage() {
  const rows = await getAserrioProduccionForReport()
  return <DetalleAserraderoReportClient rows={rows} />
}
