import { getProduccionSectorForReport } from '@/lib/server/produccion-sector-report-data'
import { DetalleSectorReportClient } from './detalle-sector-client'

export default async function DetalleSectorReportPage() {
  const rows = await getProduccionSectorForReport()
  return <DetalleSectorReportClient rows={rows} />
}
