import * as XLSX from 'xlsx'
import { formatDateCL } from '@/lib/date'
import type { DescortezadoProductionRow } from '@/components/descortezado/types'

function buildFileName(base: string, fechaDesde: string, fechaHasta: string, ext: string) {
  let fileName = base
  if (fechaDesde && fechaHasta) fileName += `_${fechaDesde}_${fechaHasta}`
  else if (fechaDesde) fileName += `_desde_${fechaDesde}`
  else if (fechaHasta) fileName += `_hasta_${fechaHasta}`
  return `${fileName}.${ext}`
}

function rechazoM3Total(item: DescortezadoProductionRow) {
  const sistema = item.detalles.reduce(
    (sum, d) => sum + parseFloat(d.mts3Rechazo?.toString() || '0'),
    0
  )
  const manual = parseFloat(item.m3RechazoManual || '0') || 0
  return sistema + manual
}

/** Exporta la tabla de registros (historial + detalle por trozo) — Excel original del módulo. */
export function exportDescortezadoRegistrosExcel(
  production: DescortezadoProductionRow[],
  fechaDesde: string,
  fechaHasta: string
): void {
  const historialRows = production.map((item) => ({
    Fecha: formatDateCL(item.fecha),
    Máquina: item.maquina?.nombre ?? '—',
    'N° mediciones': item.detalles?.length ?? 0,
    Cantidad: item.total,
    'Rechazo (piezas)': item.detalles.reduce((s, d) => s + (d.cantidadRechazo || 0), 0),
    'Total (M³ JAS)': parseFloat(item.mts3),
    'Rechazo (M³ JAS)': rechazoM3Total(item),
    'Rechazo manual (M³ JAS)': parseFloat(item.m3RechazoManual || '0') || 0,
  }))

  const detalleRows: Record<string, string | number>[] = []
  production.forEach((item) => {
    item.detalles?.forEach((d) => {
      const medida = d.trozo?.medida
        ? d.trozo.medida.includes('"')
          ? d.trozo.medida
          : `${d.trozo.medida}"`
        : '—'
      detalleRows.push({
        Fecha: formatDateCL(item.fecha),
        Máquina: item.maquina?.nombre ?? '—',
        Medida: medida,
        Trozo: d.trozo?.nombre ?? '—',
        Cantidad: d.cantidad,
        'Rechazo (piezas)': d.cantidadRechazo || 0,
        'Factor (M³ JAS)': d.trozo ? parseFloat(d.trozo.mts3) : 0,
        'Total (M³ JAS)': parseFloat(d.mts3?.toString() || '0'),
        'Rechazo (M³ JAS)': parseFloat(d.mts3Rechazo?.toString() || '0'),
      })
    })
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(historialRows), 'Historial')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detalleRows), 'Detalle')
  XLSX.writeFile(wb, buildFileName('descortezado_registros', fechaDesde, fechaHasta, 'xlsx'))
}
