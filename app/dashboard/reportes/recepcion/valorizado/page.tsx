import { getProveedoresForReport } from '@/lib/server/recepciones-report-data'
import { ValorizadoReportClient } from './valorizado-client'

export default async function ValorizadoRecepcionPage() {
  const proveedores = await getProveedoresForReport()
  return <ValorizadoReportClient proveedores={proveedores} />
}
