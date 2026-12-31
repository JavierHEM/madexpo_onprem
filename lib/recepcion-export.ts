import * as XLSX from 'xlsx'
import { formatDateCL } from '@/lib/date'
import type { RecepcionRow } from '@/lib/recepcion-types'
import { sumarTruncados3, truncar3 } from '@/lib/truncar'

type Celda = string | number

/** Una columna del Excel: encabezado, ancho, formato numérico opcional y cómo obtener su valor. */
type Columna<T> = { titulo: string; ancho: number; formato?: string; total?: boolean; valor: (x: T) => Celda }

const FMT_PIEZAS = '#,##0'
const FMT_M3 = '#,##0.0000'
const FMT_M3_TRUNC = '#,##0.000'

function fmtMedida(m: string) {
  const s = String(m).trim()
  if (s.includes('"')) return s
  return `${s}"`
}

/** Evita colas de coma flotante al sumar m³ (p. ej. 1.2 + 0.1). */
function redondear4(n: number) {
  return Math.round(n * 10000) / 10000
}

const num = (s: string) => parseFloat(s) || 0

function piezasGuia(r: RecepcionRow) {
  return r.detalles.reduce((s, d) => s + d.cantidad, 0)
}

function piezasRechazoGuia(r: RecepcionRow) {
  return r.detalles.reduce((s, d) => s + d.cantidadRechazo, 0)
}

/**
 * Resumen por guía: primero la identificación (guía, proveedor, predio con rol y certificación, transporte),
 * después las cantidades agrupadas (piezas y m³: aceptado, rechazado, total recepcionado).
 */
const COLS_RESUMEN: Columna<RecepcionRow>[] = [
  { titulo: 'ID', ancho: 7, valor: (r) => r.id },
  { titulo: 'Fecha', ancho: 11, valor: (r) => formatDateCL(r.fecha) },
  { titulo: 'N° Guía', ancho: 12, valor: (r) => r.numeroGuia },
  { titulo: 'Proveedor', ancho: 28, valor: (r) => r.proveedor?.nombre ?? '—' },
  { titulo: 'Predio', ancho: 22, valor: (r) => r.predio?.nombre ?? '—' },
  { titulo: 'Rol predio', ancho: 14, valor: (r) => r.predioRol ?? '—' },
  { titulo: 'Certificación', ancho: 18, valor: (r) => r.predioCertificacion ?? '—' },
  { titulo: 'Tipo madera', ancho: 16, valor: (r) => r.tipoMadera ?? '—' },
  { titulo: 'Patente', ancho: 10, valor: (r) => r.patente ?? '—' },
  { titulo: 'Chofer', ancho: 22, valor: (r) => r.chofer ?? '—' },
  { titulo: 'Piezas aceptadas', ancho: 11, formato: FMT_PIEZAS, total: true, valor: piezasGuia },
  { titulo: 'Piezas rechazadas', ancho: 11, formato: FMT_PIEZAS, total: true, valor: piezasRechazoGuia },
  {
    titulo: 'Total piezas recepcionadas',
    ancho: 14,
    formato: FMT_PIEZAS,
    total: true,
    valor: (r) => piezasGuia(r) + piezasRechazoGuia(r),
  },
  { titulo: 'M³ JAS aceptados', ancho: 12, formato: FMT_M3, total: true, valor: (r) => r.m3Jas },
  { titulo: 'M³ JAS rechazados', ancho: 12, formato: FMT_M3, total: true, valor: (r) => r.m3Rechazo },
  {
    titulo: 'Total M³ JAS recepcionados',
    ancho: 14,
    formato: FMT_M3,
    total: true,
    valor: (r) => redondear4(r.m3Jas + r.m3Rechazo),
  },
  { titulo: 'Observaciones', ancho: 30, valor: (r) => r.observaciones ?? '' },
]

type DetalleFila = { r: RecepcionRow; d: RecepcionRow['detalles'][number] }

const COLS_DETALLE: Columna<DetalleFila>[] = [
  { titulo: 'ID recepción', ancho: 10, valor: ({ r }) => r.id },
  { titulo: 'Fecha', ancho: 11, valor: ({ r }) => formatDateCL(r.fecha) },
  { titulo: 'N° Guía', ancho: 12, valor: ({ r }) => r.numeroGuia },
  { titulo: 'Proveedor', ancho: 28, valor: ({ r }) => r.proveedor?.nombre ?? '—' },
  { titulo: 'Predio', ancho: 22, valor: ({ r }) => r.predio?.nombre ?? '—' },
  { titulo: 'Medida', ancho: 8, valor: ({ d }) => fmtMedida(d.medida) },
  { titulo: 'Trozo', ancho: 24, valor: ({ d }) => d.nombre },
  { titulo: 'Piezas aceptadas', ancho: 11, formato: FMT_PIEZAS, total: true, valor: ({ d }) => d.cantidad },
  { titulo: 'Piezas rechazadas', ancho: 11, formato: FMT_PIEZAS, total: true, valor: ({ d }) => d.cantidadRechazo },
  {
    titulo: 'Total piezas recepcionadas',
    ancho: 14,
    formato: FMT_PIEZAS,
    total: true,
    valor: ({ d }) => d.cantidad + d.cantidadRechazo,
  },
  { titulo: 'M³ JAS aceptados', ancho: 12, formato: FMT_M3, total: true, valor: ({ d }) => num(d.mts3) },
  { titulo: 'M³ JAS rechazados', ancho: 12, formato: FMT_M3, total: true, valor: ({ d }) => num(d.mts3Rechazo) },
  {
    titulo: 'Total M³ JAS recepcionados',
    ancho: 14,
    formato: FMT_M3,
    total: true,
    valor: ({ d }) => redondear4(num(d.mts3) + num(d.mts3Rechazo)),
  },
]

/** Hoja con encabezado, filas, fila "Total" (columnas numéricas), formatos, filtro y encabezado fijo. */
function hoja<T>(cols: Columna<T>[], items: T[], totalSiempre = false): XLSX.WorkSheet {
  const filas: Celda[][] = items.map((x) => cols.map((c) => c.valor(x)))
  const aoa: Celda[][] = [cols.map((c) => c.titulo), ...filas]
  if (items.length > 1 || (totalSiempre && items.length > 0)) {
    aoa.push(
      cols.map((c, i) => {
        if (i === 0) return 'Total'
        if (!c.total) return ''
        const suma = filas.reduce((s, f) => s + (Number(f[i]) || 0), 0)
        if (c.formato === FMT_M3_TRUNC) return Math.round(suma * 1000) / 1000
        return c.formato === FMT_M3 ? redondear4(suma) : suma
      })
    )
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  cols.forEach((c, ci) => {
    if (!c.formato) return
    for (let r = 1; r < aoa.length; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: ci })]
      if (cell?.t === 'n') cell.z = c.formato
    }
  })
  ws['!cols'] = cols.map((c) => ({ wch: c.ancho }))
  if (items.length) {
    ws['!autofilter'] = {
      ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: items.length, c: cols.length - 1 } }),
    }
  }
  return ws
}

/** Diámetro tal cual, sin comillas de pulgadas. */
const diametro = (m: string) => String(m).replace(/"/g, '').trim()

/**
 * Informe de guía para el proveedor: m³ truncados a 3 decimales (totales = suma de filas truncadas),
 * columna "Diámetro" sin comillas y sin columna "Trozo".
 */
const COLS_RESUMEN_INFORME: Columna<RecepcionRow>[] = COLS_RESUMEN.map((c) => {
  if (c.titulo === 'M³ JAS aceptados')
    return { ...c, formato: FMT_M3_TRUNC, valor: (r: RecepcionRow) => sumarTruncados3(r.detalles.map((d) => d.mts3)) }
  if (c.titulo === 'M³ JAS rechazados')
    return { ...c, formato: FMT_M3_TRUNC, valor: (r: RecepcionRow) => sumarTruncados3(r.detalles.map((d) => d.mts3Rechazo)) }
  if (c.titulo === 'Total M³ JAS recepcionados')
    return {
      ...c,
      formato: FMT_M3_TRUNC,
      valor: (r: RecepcionRow) =>
        sumarTruncados3([...r.detalles.map((d) => d.mts3), ...r.detalles.map((d) => d.mts3Rechazo)]),
    }
  return c
})

const COLS_DETALLE_INFORME: Columna<DetalleFila>[] = COLS_DETALLE.filter((c) => c.titulo !== 'Trozo').map((c) => {
  if (c.titulo === 'Medida') return { ...c, titulo: 'Diámetro', valor: ({ d }: DetalleFila) => diametro(d.medida) }
  if (c.titulo === 'M³ JAS aceptados') return { ...c, formato: FMT_M3_TRUNC, valor: ({ d }: DetalleFila) => truncar3(d.mts3) }
  if (c.titulo === 'M³ JAS rechazados')
    return { ...c, formato: FMT_M3_TRUNC, valor: ({ d }: DetalleFila) => truncar3(d.mts3Rechazo) }
  if (c.titulo === 'Total M³ JAS recepcionados')
    return {
      ...c,
      formato: FMT_M3_TRUNC,
      valor: ({ d }: DetalleFila) => sumarTruncados3([d.mts3, d.mts3Rechazo]),
    }
  return c
})

function buildWorkbookInforme(row: RecepcionRow) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, hoja(COLS_RESUMEN_INFORME, [row]), 'Resumen')
  const detalle = row.detalles.map((d) => ({ r: row, d }))
  if (detalle.length > 0) XLSX.utils.book_append_sheet(wb, hoja(COLS_DETALLE_INFORME, detalle, true), 'Detalle')
  return wb
}

function buildWorkbook(rows: RecepcionRow[]) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, hoja(COLS_RESUMEN, rows), 'Resumen')
  const detalle = rows.flatMap((r) => r.detalles.map((d) => ({ r, d })))
  if (detalle.length > 0) XLSX.utils.book_append_sheet(wb, hoja(COLS_DETALLE, detalle), 'Detalle trozos')
  return wb
}

export function exportRecepcionesExcel(rows: RecepcionRow[], fileNameBase: string) {
  const wb = buildWorkbook(rows)
  XLSX.writeFile(wb, `${fileNameBase}.xlsx`)
}

export function exportRecepcionInformeExcel(row: RecepcionRow) {
  const wb = buildWorkbookInforme(row)
  const guia = row.numeroGuia.replace(/[^\w.-]+/g, '_')
  XLSX.writeFile(wb, `recepcion_${row.id}_guia_${guia}.xlsx`)
}
