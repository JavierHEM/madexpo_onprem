/**
 * Formato de Excel pedido por Madexpo (Richard, dic-2026): hoja de detalle con columna
 * "Centro de costo" y, a la derecha, dos resúmenes tipo tabla dinámica:
 *  - RESUMEN POR CENTRO: centro → productos (m³, paquetes, piezas) + Total general.
 *  - RESUMEN TOTAL: un renglón por centro + Total general.
 * Se usa en inventario (detalle de toma), stock en planta y salidas.
 */
import type { WorkSheet } from 'xlsx'

export type FilaResumenCentro = {
  centro: string | null | undefined
  producto: string | null | undefined
  m3: number | null | undefined
  piezas: number | null | undefined
  /** Código del paquete (QR). Paquetes = códigos distintos; sin código cuenta la fila. */
  paquete?: string | null
}

export const SIN_CENTRO = 'Sin centro'
export const FMT_M3_EXCEL = '#,##0.000'
export const FMT_ENTERO_EXCEL = '#,##0'

type Acum = { m3: number; piezas: number; paquetes: Set<string> }

function nuevoAcum(): Acum {
  return { m3: 0, piezas: 0, paquetes: new Set() }
}

function sumar(a: Acum, f: FilaResumenCentro, idx: number) {
  a.m3 += Number(f.m3) || 0
  a.piezas += Number(f.piezas) || 0
  a.paquetes.add(f.paquete?.trim() ? `q:${f.paquete.trim()}` : `fila:${idx}`)
}

const redondear3 = (v: number) => Math.round(v * 1000) / 1000

/** Agrupa filas por centro y producto (orden alfabético, "Sin centro" al final). */
export function agruparPorCentro(filas: FilaResumenCentro[]) {
  const total = nuevoAcum()
  const centros = new Map<string, { acum: Acum; productos: Map<string, Acum> }>()
  filas.forEach((f, i) => {
    const c = f.centro?.trim() || SIN_CENTRO
    const p = f.producto?.trim() || 'Sin producto'
    let g = centros.get(c)
    if (!g) centros.set(c, (g = { acum: nuevoAcum(), productos: new Map() }))
    let pa = g.productos.get(p)
    if (!pa) g.productos.set(p, (pa = nuevoAcum()))
    sumar(pa, f, i)
    sumar(g.acum, f, i)
    sumar(total, f, i)
  })
  const orden = (a: string, b: string) =>
    a === SIN_CENTRO ? 1 : b === SIN_CENTRO ? -1 : a.localeCompare(b, 'es')
  const lista = Array.from(centros.entries())
    .sort(([a], [b]) => orden(a, b))
    .map(([centro, g]) => ({
      centro,
      acum: g.acum,
      productos: Array.from(g.productos.entries()).sort(([a], [b]) => a.localeCompare(b, 'es')),
    }))
  return { centros: lista, total }
}

/**
 * Escribe los dos resúmenes en `ws` a partir de la columna `colInicio` (0 = A), fila 2,
 * dejando una columna libre de separación respecto del detalle. Ajusta !ref y anchos.
 */
export function escribirResumenCentro(
  XLSX: typeof import('xlsx'),
  ws: WorkSheet,
  filas: FilaResumenCentro[],
  colInicio: number
) {
  const { centros, total } = agruparPorCentro(filas)
  const fila = (a: Acum) => [redondear3(a.m3), a.paquetes.size, a.piezas]
  const enc = ['CENTRO / PRODUCTO', 'Suma de m³', 'PAQUETES', 'Suma de piezas']

  const aoa: (string | number | null)[][] = []
  aoa.push(['RESUMEN POR CENTRO', ...enc])
  for (const c of centros) {
    aoa.push([null, c.centro, ...fila(c.acum)])
    for (const [prod, a] of c.productos) aoa.push([null, `   ${prod}`, ...fila(a)])
  }
  aoa.push([null, 'Total general', ...fila(total)])
  aoa.push([])
  aoa.push(['RESUMEN TOTAL', 'CENTRO', 'Suma de m³', 'PAQUETES', 'Suma de piezas'])
  for (const c of centros) aoa.push([null, c.centro, ...fila(c.acum)])
  aoa.push([null, 'Total general', ...fila(total)])

  const origen = XLSX.utils.encode_cell({ r: 1, c: colInicio })
  XLSX.utils.sheet_add_aoa(ws, aoa, { origin: origen })

  // Formatos numéricos de las columnas m³ / paquetes / piezas del resumen.
  for (let r = 1; r < 1 + aoa.length; r++) {
    const formatos: [number, string][] = [
      [colInicio + 2, FMT_M3_EXCEL],
      [colInicio + 3, FMT_ENTERO_EXCEL],
      [colInicio + 4, FMT_ENTERO_EXCEL],
    ]
    for (const [c, z] of formatos) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })]
      if (cell && cell.t === 'n') cell.z = z
    }
  }

  const cols = ws['!cols'] ?? []
  cols[colInicio - 1] = cols[colInicio - 1] ?? { wch: 3 }
  cols[colInicio] = { wch: 20 }
  cols[colInicio + 1] = { wch: 34 }
  cols[colInicio + 2] = { wch: 14 }
  cols[colInicio + 3] = { wch: 11 }
  cols[colInicio + 4] = { wch: 15 }
  ws['!cols'] = cols
}

/**
 * Hoja de detalle (json → sheet) + resúmenes a la derecha. `columnas` define orden y
 * encabezados del detalle; `formatos` asigna formato numérico por encabezado.
 */
export function hojaDetalleConResumen<T extends Record<string, string | number | null>>(
  XLSX: typeof import('xlsx'),
  detalle: T[],
  resumen: FilaResumenCentro[],
  opciones: { columnas: (keyof T & string)[]; anchos?: number[]; formatos?: Partial<Record<keyof T & string, string>> }
): WorkSheet {
  const ws = XLSX.utils.json_to_sheet(detalle, { header: opciones.columnas })
  const nCols = opciones.columnas.length
  if (opciones.formatos) {
    opciones.columnas.forEach((h, c) => {
      const z = opciones.formatos?.[h]
      if (!z) return
      for (let r = 1; r <= detalle.length; r++) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })]
        if (cell && cell.t === 'n') cell.z = z
      }
    })
  }
  ws['!cols'] = opciones.columnas.map((h, i) => ({ wch: opciones.anchos?.[i] ?? Math.max(10, h.length + 2) }))
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: detalle.length, c: nCols - 1 } }) }
  escribirResumenCentro(XLSX, ws, resumen, nCols + 2)
  return ws
}
