import {
  getProveedoresForReport,
  getRecepcionesForReport,
} from '@/lib/server/recepciones-report-data'
import { DetalleProveedorReportClient } from './detalle-proveedor-client'

export default async function DetalleProveedorReportPage() {
  const [{ mensualRows }, proveedores] = await Promise.all([
    getRecepcionesForReport(),
    getProveedoresForReport(),
  ])
  return <DetalleProveedorReportClient rows={mensualRows} proveedores={proveedores} />
}
