import { getMaquinasParaReportes } from '@/lib/server/aserrio-report-data'
import { ConsumoMaquinaReportClient } from './consumo-maquina-client'

/** Los movimientos se cargan desde el cliente según el rango de fechas (getConsumoMaquinaData). */
export default async function ConsumoMaquinaReportPage() {
  const maquinas = await getMaquinasParaReportes()
  return <ConsumoMaquinaReportClient maquinas={maquinas} />
}
