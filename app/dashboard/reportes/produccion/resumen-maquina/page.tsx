import {
  getAserrioProduccionForReport,
  getMaquinasAserraderoForReport,
} from '@/lib/server/aserrio-report-data'
import { ResumenMaquinaReportClient } from './resumen-maquina-client'

export default async function ResumenMaquinaReportPage() {
  const [rows, maquinas] = await Promise.all([
    getAserrioProduccionForReport(),
    getMaquinasAserraderoForReport(),
  ])
  return <ResumenMaquinaReportClient rows={rows} maquinas={maquinas} />
}
