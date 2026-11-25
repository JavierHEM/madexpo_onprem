import * as XLSX from 'xlsx'
import type { ValorizadoReport } from '@/lib/recepcion-valorizado-report'

function precioColumna(report: ValorizadoReport): string | number {
  if (report.preciosAplicados.length === 1) return report.preciosAplicados[0] ?? 0
  if (report.preciosAplicados.length > 1) return 'Según fecha de cada guía'
  return 0
}

function fileName(report: ValorizadoReport): string {
  const mes = String(report.mes).padStart(2, '0')
  const slug = report.proveedorNombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)
  return `valorizado_recepcion_${report.anio}-${mes}_${slug || 'proveedor'}.xlsx`
}

export function exportRecepcionValorizadoExcel(report: ValorizadoReport): void {
  const detalle: Record<string, string | number>[] = []
  const liquidacion: Record<string, string | number>[] = []

  for (const predio of report.predios) {
    for (const d of predio.diametros) {
      detalle.push({
        Proveedor: report.proveedorNombre,
        RUT: report.proveedorRut,
        Mes: report.mesLabel,
        'Precio pactado $/m³': precioColumna(report),
        Predio: predio.predioNombre,
        Rol: predio.predioRol,
        Diámetro: d.diametro,
        'Cantidad trozos': d.cantidad,
        'm³ JAS': d.mts3,
        'Valor cosecha $': d.valorCosecha,
      })
    }
    liquidacion.push({
      Proveedor: report.proveedorNombre,
      RUT: report.proveedorRut,
      Mes: report.mesLabel,
      Predio: predio.predioNombre,
      Rol: predio.predioRol,
      'Precio pactado $/m³': precioColumna(report),
      'Cantidad trozos': predio.cantidad,
      'm³ JAS': predio.mts3,
      'Monto recepción $': predio.montoRecepcion,
      'Flete $': predio.montoFlete,
      'Bono $': predio.montoBono,
      'Extras $': predio.extras.reduce((s, e) => s + e.monto, 0),
      'Total condiciones $': predio.totalExtras,
      'Monto factura $': predio.montoFactura,
    })
    for (const extra of predio.extras) {
      liquidacion.push({
        Proveedor: report.proveedorNombre,
        RUT: report.proveedorRut,
        Mes: report.mesLabel,
        Predio: predio.predioNombre,
        Rol: predio.predioRol,
        'Precio pactado $/m³': '',
        'Cantidad trozos': '',
        'm³ JAS': '',
        'Monto recepción $': '',
        'Flete $': '',
        'Bono $': '',
        'Extras $': extra.monto,
        'Total condiciones $': extra.concepto,
        'Monto factura $': '',
      })
    }
  }

  if (report.predios.length > 0) {
    liquidacion.push({
      Proveedor: 'Total proveedor',
      RUT: report.proveedorRut,
      Mes: report.mesLabel,
      Predio: '',
      Rol: '',
      'Precio pactado $/m³': precioColumna(report),
      'Cantidad trozos': report.totales.cantidad,
      'm³ JAS': report.totales.mts3,
      'Monto recepción $': report.totales.montoRecepcion,
      'Flete $': report.totales.montoFlete,
      'Bono $': report.totales.montoBono,
      'Extras $': report.totales.totalExtrasLineas,
      'Total condiciones $': report.totales.totalExtras,
      'Monto factura $': report.totales.montoFactura,
    })
  }

  const wb = XLSX.utils.book_new()
  const wsLiquidacion = XLSX.utils.json_to_sheet(
    liquidacion.length > 0
      ? liquidacion
      : [{ Proveedor: report.proveedorNombre, Mes: report.mesLabel, 'Monto factura $': 0 }]
  )
  const wsDetalle = XLSX.utils.json_to_sheet(
    detalle.length > 0 ? detalle : [{ Proveedor: report.proveedorNombre, Mes: report.mesLabel }]
  )
  XLSX.utils.book_append_sheet(wb, wsLiquidacion, 'Liquidación')
  XLSX.utils.book_append_sheet(wb, wsDetalle, 'Diámetros')
  XLSX.writeFile(wb, fileName(report))
}
