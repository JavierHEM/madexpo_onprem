import { getMaquinasParaReportes, getTiemposMuertosForReport } from '@/lib/server/aserrio-report-data'
import { TiemposMuertosReportClient } from './tiempos-muertos-client'

export default async function TiemposMuertosReportPage() {
  const [rows, maquinas] = await Promise.all([getTiemposMuertosForReport(), getMaquinasParaReportes()])
  return <TiemposMuertosReportClient rows={rows} maquinas={maquinas} />
}
