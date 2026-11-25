import { getLargoNominalRecepcion, getRecepcionesForReport } from '@/lib/server/recepciones-report-data'
import { DetalleTrozosReportClient } from './detalle-trozos-client'

export default async function DetalleTrozosReportPage() {
  const [{ rows }, largoNominal] = await Promise.all([
    getRecepcionesForReport({ take: 2000 }),
    getLargoNominalRecepcion(),
  ])
  return <DetalleTrozosReportClient rows={rows} largoNominal={largoNominal} />
}
