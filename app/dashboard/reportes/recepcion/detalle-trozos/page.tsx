import { getRecepcionesForReport } from '@/lib/server/recepciones-report-data'
import { DetalleTrozosReportClient } from './detalle-trozos-client'

export default async function DetalleTrozosReportPage() {
  const { rows } = await getRecepcionesForReport({ take: 2000 })
  return <DetalleTrozosReportClient rows={rows} />
}
