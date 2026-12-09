import { getMaquinasParaReportes } from '@/lib/server/aserrio-report-data'
import { ResumenMaquinaReportClient } from './resumen-maquina-client'

/** La producción se carga desde el cliente según el rango de fechas (getConsumoMaquinaData). */
export default async function ResumenMaquinaReportPage() {
  const maquinas = await getMaquinasParaReportes()
  return <ResumenMaquinaReportClient maquinas={maquinas} />
}
