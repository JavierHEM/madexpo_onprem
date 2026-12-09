import * as XLSX from 'xlsx'
import {
  esM3Jas,
  nombreArchivoResumenProduccion,
  periodoResumenProduccion,
  type ResumenProduccionFiltros,
  type ResumenProduccionReport,
} from '@/lib/produccion-maquina-resumen-report'

/** m³ con los decimales de la guía: JAS 4, producción 3. */
function redondear(n: number, decimales: number) {
  const f = 10 ** decimales
  return Math.round(n * f) / f
}

export function exportResumenProduccionExcel(
  report: ResumenProduccionReport,
  filtros: ResumenProduccionFiltros,
  filtrosTexto: string
): void {
  const sheetRows: (string | number)[][] = [
    ['Período', periodoResumenProduccion(filtros.fechaDesde, filtros.fechaHasta)],
    ['Filtros', filtrosTexto],
    [],
    ['Proceso', 'Máquina', 'Código', 'Registros', 'Total piezas', 'Total m³', 'Paquetes'],
    ...report.filas.map((f) => [
      f.proceso,
      f.maquina,
      f.codigo,
      f.registros,
      f.piezas,
      redondear(f.m3, esM3Jas(f.proceso) ? 4 : 3),
      f.paquetes,
    ]),
  ]
  if (report.filas.length > 0) {
    sheetRows.push([
      'Totales',
      '',
      '',
      report.totales.registros,
      report.totales.piezas,
      report.totales.m3 === null
        ? 'No aplica (varios procesos)'
        : redondear(report.totales.m3, report.filas[0] && esM3Jas(report.filas[0].proceso) ? 4 : 3),
      report.totales.paquetes,
    ])
  }
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  ws['!cols'] = [{ wch: 18 }, { wch: 28 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen máquina')
  XLSX.writeFile(wb, nombreArchivoResumenProduccion(filtros, 'xlsx'))
}
