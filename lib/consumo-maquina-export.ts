import * as XLSX from 'xlsx'
import {
  SIN_CENTRO_COSTO,
  type ConsumoMaquinaReport,
  type MovimientoMaquinaRow,
} from '@/lib/consumo-maquina-report'

type Celda = string | number | Date | null

const FMT_M3 = '#,##0.000'
const FMT_PIEZAS = '#,##0'
const FMT_PCT = '0.0%'
const FMT_FECHA = 'dd-mm-yyyy'

function fechaExcel(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  // Mediodía UTC: evita que Excel muestre el día anterior por zona horaria.
  return new Date(Date.UTC(y!, m! - 1, d!, 12))
}

function fechaTexto(ymd: string): string {
  const [y, m, d] = ymd.split('-')
  return `${d}-${m}-${y}`
}

/** Aplica formato numérico a columnas (índice 0) desde la fila `desde` (índice 0). */
function formatear(ws: XLSX.WorkSheet, formatos: Record<number, string>, desde: number) {
  const ref = ws['!ref']
  if (!ref) return
  const rango = XLSX.utils.decode_range(ref)
  for (let r = desde; r <= rango.e.r; r++) {
    for (const [c, z] of Object.entries(formatos)) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: Number(c) })]
      if (cell && (cell.t === 'n' || cell.t === 'd')) cell.z = z
    }
  }
}

function anchos(ws: XLSX.WorkSheet, cols: number[]) {
  ws['!cols'] = cols.map((wch) => ({ wch }))
}

function encabezado(report: ConsumoMaquinaReport, titulo: string, filtrosTexto: string): Celda[][] {
  return [
    [titulo],
    ['Período', `${fechaTexto(report.filtros.fechaDesde)} al ${fechaTexto(report.filtros.fechaHasta)}`],
    ['Filtros', filtrosTexto],
    [],
  ]
}

const COLS_DETALLE = [
  'Fecha',
  'Turno',
  'Proceso',
  'Máquina',
  'Cód. máquina',
  'Origen',
  'Producto',
  'Cód. Softland',
  'Medida',
  'Cód. centro de costo',
  'Centro de costo',
  'Piezas',
  'm³',
  'Referencia',
]

function hojaDetalle(
  report: ConsumoMaquinaReport,
  titulo: string,
  filtrosTexto: string,
  filas: MovimientoMaquinaRow[]
): XLSX.WorkSheet {
  const head = encabezado(report, titulo, filtrosTexto)
  const datos: Celda[][] = filas.map((f) => [
    fechaExcel(f.fecha),
    f.turno ?? '',
    f.proceso,
    f.maquina,
    f.maquinaCodigo ?? '',
    f.origen,
    f.producto,
    f.codigoSoftland ?? '',
    f.medida ?? '',
    f.centroCostoCodigo ?? '',
    f.centroCostoNombre ?? SIN_CENTRO_COSTO,
    f.piezas,
    f.m3,
    f.referencia ?? '',
  ])
  const total: Celda[] = [
    'Total',
    ...Array(10).fill(''),
    filas.reduce((s, f) => s + f.piezas, 0),
    filas.reduce((s, f) => s + f.m3, 0),
    `${filas.length} registros`,
  ]
  const aoa: Celda[][] = [...head, COLS_DETALLE, ...datos, ...(filas.length ? [total] : [['Sin registros en el período']])]
  const ws = XLSX.utils.aoa_to_sheet(aoa, { cellDates: true })
  const filaCols = head.length
  formatear(ws, { 0: FMT_FECHA, 11: FMT_PIEZAS, 12: FMT_M3 }, filaCols + 1)
  if (filas.length) {
    ws['!autofilter'] = {
      ref: XLSX.utils.encode_range({ s: { r: filaCols, c: 0 }, e: { r: filaCols + filas.length, c: COLS_DETALLE.length - 1 } }),
    }
  }
  anchos(ws, [11, 8, 17, 24, 12, 19, 42, 13, 10, 12, 18, 9, 11, 26])
  return ws
}

function hojaResumen(report: ConsumoMaquinaReport, filtrosTexto: string): XLSX.WorkSheet {
  const aoa: Celda[][] = [
    ...encabezado(report, 'Consumo y rendimiento por máquina — Madexpo', filtrosTexto),
    ['Rendimiento = m³ producidos / m³ consumidos en el período.'],
    ['Los procesos son etapas en cadena (el trozo descortezado se vuelve a consumir en aserradero): no se suman entre sí.'],
    ['RESUMEN POR PROCESO'],
    ['Proceso', 'm³ consumidos', 'm³ producidos', 'Rendimiento'],
    ...report.porProceso.map((p) => [p.proceso, p.m3Consumo, p.m3Produccion, p.rendimiento]),
    [],
    ['RESUMEN POR MÁQUINA'],
    ['Proceso', 'Máquina', 'Cód. máquina', 'Piezas consumidas', 'm³ consumidos', 'Piezas producidas', 'm³ producidos', 'Rendimiento'],
    ...report.porMaquina.map((m) => [
      m.proceso,
      m.maquina,
      m.maquinaCodigo ?? '',
      m.piezasConsumo,
      m.m3Consumo,
      m.piezasProduccion,
      m.m3Produccion,
      m.rendimiento,
    ]),
    [],
    ['En aserradero el consumo de trozos se registra en la máquina "Aserradero" y la producción en mesas y stackers: el rendimiento de ese proceso se lee en el resumen por proceso.'],
  ]
  const ws = XLSX.utils.aoa_to_sheet(aoa.map((r) => r.map((c) => (c == null ? '—' : c))))
  // Formatos: bloque por proceso (cols 1-2 m³, 3 %) y bloque por máquina (3,5 piezas; 4,6 m³; 7 %).
  const inicioProceso = 8
  const finProceso = inicioProceso + report.porProceso.length - 1
  for (let r = inicioProceso; r <= finProceso; r++) {
    for (const [c, z] of [[1, FMT_M3], [2, FMT_M3], [3, FMT_PCT]] as const) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })]
      if (cell?.t === 'n') cell.z = z
    }
  }
  formatear(ws, { 3: FMT_PIEZAS, 4: FMT_M3, 5: FMT_PIEZAS, 6: FMT_M3, 7: FMT_PCT }, finProceso + 3)
  anchos(ws, [22, 24, 14, 17, 15, 17, 15, 13])
  return ws
}

function hojaCentroCosto(report: ConsumoMaquinaReport, filtrosTexto: string): XLSX.WorkSheet {
  const centros = Array.from(new Set(report.porCentroCosto.map((c) => c.centroCosto)))
  const valor = (cc: string, tipo: 'Consumo' | 'Producción', k: 'piezas' | 'm3') =>
    report.porCentroCosto.find((c) => c.centroCosto === cc && c.tipo === tipo)?.[k] ?? 0
  const head = encabezado(report, 'Consumo y producción por centro de costo', filtrosTexto)
  const aoa: Celda[][] = [
    ...head,
    ['Centro de costo', 'Piezas consumidas', 'm³ consumidos', 'Piezas producidas', 'm³ producidos'],
    ...centros.map((cc) => [
      cc,
      valor(cc, 'Consumo', 'piezas'),
      valor(cc, 'Consumo', 'm3'),
      valor(cc, 'Producción', 'piezas'),
      valor(cc, 'Producción', 'm3'),
    ]),
    [
      'Total',
      report.totales.piezasConsumo,
      report.totales.m3Consumo,
      report.totales.piezasProduccion,
      report.totales.m3Produccion,
    ],
    [],
    [`Los trozos (descortezado y consumo de aserradero) no tienen centro de costo en el maestro: aparecen como "${SIN_CENTRO_COSTO}".`],
  ]
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  formatear(ws, { 1: FMT_PIEZAS, 2: FMT_M3, 3: FMT_PIEZAS, 4: FMT_M3 }, head.length + 1)
  anchos(ws, [30, 17, 15, 17, 15])
  return ws
}

export function nombreArchivoConsumoMaquina(report: ConsumoMaquinaReport): string {
  return `consumo_rendimiento_maquina_${report.filtros.fechaDesde}_${report.filtros.fechaHasta}.xlsx`
}

/** Construye el libro (sin descargar). Se usa también para generar el ejemplo fuera del navegador. */
export function construirConsumoMaquinaExcel(report: ConsumoMaquinaReport, filtrosTexto: string): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, hojaResumen(report, filtrosTexto), 'Resumen')
  XLSX.utils.book_append_sheet(wb, hojaDetalle(report, 'Detalle de consumo por máquina', filtrosTexto, report.consumos), 'Consumo')
  XLSX.utils.book_append_sheet(
    wb,
    hojaDetalle(report, 'Detalle de producción por máquina', filtrosTexto, report.producciones),
    'Producción'
  )
  XLSX.utils.book_append_sheet(wb, hojaCentroCosto(report, filtrosTexto), 'Centro de costo')
  return wb
}

export function exportConsumoMaquinaExcel(report: ConsumoMaquinaReport, filtrosTexto: string): void {
  XLSX.writeFile(construirConsumoMaquinaExcel(report, filtrosTexto), nombreArchivoConsumoMaquina(report))
}

