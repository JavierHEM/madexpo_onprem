import { getRecepcionesForReport } from '@/lib/server/recepciones-report-data'
import { ResumenMensualReportClient } from './resumen-mensual-client'

export default async function ResumenMensualReportPage() {
  const { mensualRows } = await getRecepcionesForReport()
  return <ResumenMensualReportClient rows={mensualRows} />
}
