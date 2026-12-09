import { getMaquinasParaReportes } from '@/lib/server/aserrio-report-data'
import { getProduccionSectorForReport } from '@/lib/server/produccion-sector-report-data'
import { DetalleSectorReportClient } from './detalle-sector-client'

export default async function DetalleSectorReportPage() {
  const [rows, maquinas] = await Promise.all([getProduccionSectorForReport(), getMaquinasParaReportes()])
  return <DetalleSectorReportClient rows={rows} maquinas={maquinas} />
}
