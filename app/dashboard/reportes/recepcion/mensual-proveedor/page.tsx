import {
  getLargoNominalRecepcion,
  getRecepcionesForReport,
} from '@/lib/server/recepciones-report-data'
import { MensualProveedorReportClient } from './mensual-proveedor-client'

export default async function MensualProveedorReportPage() {
  const [{ mensualRows }, largoNominal] = await Promise.all([
    getRecepcionesForReport(),
    getLargoNominalRecepcion(),
  ])
  return <MensualProveedorReportClient rows={mensualRows} largoNominal={largoNominal} />
}
