import * as XLSX from 'xlsx'
import { EMPRESA, empresaLineas } from '@/lib/empresa'
import { FMT_ENTERO_EXCEL, FMT_M3_EXCEL, hojaDetalleConResumen } from '@/lib/excel-resumen-centro'
import { formatDateCL } from '@/lib/date'
import {
  agruparStock,
  diasEnPlanta,
  labelFiltroLista,
  totalesStock,
  type StockPlantaFiltros,
  type StockPlantaRow,
} from '@/lib/stock-planta-report'

type Celda = string | number | null
const FMT_M3 = '#,##0.000'
const FMT_ENTERO = '#,##0'

function aplicarFormato(ws: XLSX.WorkSheet, cols: { m3?: number[]; entero?: number[] }, desdeFila: number) {
  const ref = ws['!ref']
  if (!ref) return
  const rango = XLSX.utils.decode_range(ref)
  for (let r = desdeFila; r <= rango.e.r; r++) {
    for (const c of cols.m3 ?? []) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })]
      if (cell && cell.t === 'n') cell.z = FMT_M3
    }
    for (const c of cols.entero ?? []) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })]
      if (cell && cell.t === 'n') cell.z = FMT_ENTERO
    }
  }
}

function encabezado(titulo: string, subtitulo: string, ncols: number): Celda[][] {
  const vacia = (txt: string): Celda[] => [txt, ...Array(Math.max(0, ncols - 1)).fill(null)]
  return [
    ...empresaLineas().map(vacia),
    vacia(''),
    vacia(titulo.toUpperCase()),
    vacia(subtitulo),
    vacia(''),
  ]
}

function mergeEncabezado(filas: number, ncols: number): XLSX.Range[] {
  return Array.from({ length: filas }, (_, r) => ({ s: { r, c: 0 }, e: { r, c: ncols - 1 } }))
}

/** Tabla de grupo (centro de costo / producto) con su total general. */
function tablaGrupo(titulo: string, etiqueta: string, grupos: ReturnType<typeof agruparStock>, tot: ReturnType<typeof totalesStock>): Celda[][] {
  return [
    [titulo.toUpperCase(), null, null, null],
    [etiqueta, 'Paquetes', 'Piezas', 'm³'],
    ...grupos.map((g): Celda[] => [g.clave, g.paquetes, g.piezas, g.m3]),
    ['TOTAL GENERAL', tot.paquetes, tot.piezas, tot.m3],
    [],
  ]
}

export function exportStockPlantaExcel(
  filas: StockPlantaRow[],
  filtros: StockPlantaFiltros,
  hoy: string
): void {
  const tot = totalesStock(filas)
  const subtitulo = `Al ${formatDateCL(hoy)} · Procesos: ${labelFiltroLista(filtros.origenes, 'Todos')} · Subcategorías: ${labelFiltroLista(filtros.subcategorias, 'Todas')} · Centros de costo: ${labelFiltroLista(filtros.centrosCosto, 'Todos')}`
  const wb = XLSX.utils.book_new()

  // Hoja Resumen
  const NC_RES = 4
  const head = encabezado('Stock en planta — Resumen', subtitulo, NC_RES)
  const bloqueCC = tablaGrupo('Por centro de costo', 'Centro de costo', agruparStock(filas, (r) => r.centroCosto), tot)
  const bloqueProd = tablaGrupo('Por producto', 'Producto', agruparStock(filas, (r) => r.producto), tot)
  const bloqueOrigen = tablaGrupo('Por proceso de origen', 'Proceso', agruparStock(filas, (r) => r.origen), tot)
  const resumen = [...head, ...bloqueCC, ...bloqueProd, ...bloqueOrigen]
  const wsRes = XLSX.utils.aoa_to_sheet(resumen)
  wsRes['!cols'] = [{ wch: 48 }, { wch: 12 }, { wch: 12 }, { wch: 14 }]
  wsRes['!merges'] = mergeEncabezado(head.length, NC_RES)
  aplicarFormato(wsRes, { m3: [3], entero: [1, 2] }, head.length)
  XLSX.utils.book_append_sheet(wb, wsRes, 'Resumen')

  // Hoja Detalle (formato Richard): detalle + resumen por centro / total a la derecha
  const detalle = filas.map((r) => ({
    'Código QR': r.codigoQr,
    Proceso: r.origen,
    'Fecha producción': r.fecha ? formatDateCL(r.fecha) : '—',
    Producto: r.producto,
    Subcategoría: r.subcategoria,
    Máquina: r.maquina ?? '—',
    'Dimensiones (mm)': r.dimensiones ?? '—',
    Piezas: r.piezas,
    'm³': r.m3,
    'Días en planta': diasEnPlanta(r.fecha, hoy),
    Ubicación: r.ubicacion,
    'Centro de costo': r.centroCostoCodigo ?? '',
  }))
  const wsDet = hojaDetalleConResumen(
    XLSX,
    detalle,
    filas.map((r) => ({
      centro: r.centroCostoCodigo,
      producto: r.producto,
      m3: r.m3,
      piezas: r.piezas,
      paquete: r.codigoQr,
    })),
    {
      columnas: ['Código QR', 'Proceso', 'Fecha producción', 'Producto', 'Subcategoría', 'Máquina', 'Dimensiones (mm)', 'Piezas', 'm³', 'Días en planta', 'Ubicación', 'Centro de costo'],
      anchos: [22, 18, 16, 34, 22, 18, 18, 10, 12, 14, 12, 16],
      formatos: { 'm³': FMT_M3_EXCEL, Piezas: FMT_ENTERO_EXCEL, 'Días en planta': FMT_ENTERO_EXCEL },
    }
  )
  XLSX.utils.book_append_sheet(wb, wsDet, 'Detalle')
  // La hoja principal es el Detalle; el Resumen con encabezado de empresa queda como segunda hoja.
  wb.SheetNames.reverse()

  wb.Props = { Title: 'Stock en planta', Author: EMPRESA.nombreCorto }
  XLSX.writeFile(wb, `stock_en_planta_${hoy}.xlsx`)
}
