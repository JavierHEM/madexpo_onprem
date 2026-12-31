/**
 * Reporte «Stock en planta»: paquetes producidos que siguen activos
 * (no consumidos por otro proceso ni despachados en una salida confirmada).
 * Lógica pura: usable en servidor, cliente y exportación.
 */

export const STOCK_ORIGENES = ['Aserradero', 'Re-aserrío', 'Remanufactura S1', 'Remanufactura S2'] as const
export type StockOrigen = (typeof STOCK_ORIGENES)[number]

export const STOCK_UBICACION_PLANTA = 'En planta'
export const STOCK_UBICACION_CAMARA = 'En cámara'

export type StockPlantaRow = {
  origen: StockOrigen
  codigoQr: string
  /** YYYY-MM-DD */
  fecha: string | null
  producto: string
  subcategoria: string
  centroCosto: string
  /** Código del centro de costo (p. ej. «MV»), null si el producto no tiene. */
  centroCostoCodigo: string | null
  maquina: string | null
  /** espesor x ancho x largo, si existe. */
  dimensiones: string | null
  piezas: number
  m3: number
  ubicacion: typeof STOCK_UBICACION_PLANTA | typeof STOCK_UBICACION_CAMARA
}

export type StockPlantaFiltros = {
  origenes: string[]
  productos: string[]
  subcategorias: string[]
  centrosCosto: string[]
  busquedaQr: string
}

export const SIN_ASIGNAR = 'Sin asignar'

export type StockTotales = { paquetes: number; piezas: number; m3: number }

export type StockGrupo = StockTotales & { clave: string }

export function filtrarStock(rows: StockPlantaRow[], f: StockPlantaFiltros): StockPlantaRow[] {
  const q = f.busquedaQr.trim().toLowerCase()
  const or = new Set(f.origenes)
  const pr = new Set(f.productos)
  const sc = new Set(f.subcategorias)
  const cc = new Set(f.centrosCosto)
  return rows.filter(
    (r) =>
      (or.size === 0 || or.has(r.origen)) &&
      (pr.size === 0 || pr.has(r.producto)) &&
      (sc.size === 0 || sc.has(r.subcategoria)) &&
      (cc.size === 0 || cc.has(r.centroCosto)) &&
      (q === '' || r.codigoQr.toLowerCase().includes(q))
  )
}

export function totalesStock(rows: StockPlantaRow[]): StockTotales {
  let piezas = 0
  let m3 = 0
  for (const r of rows) {
    piezas += r.piezas
    m3 += r.m3
  }
  return { paquetes: rows.length, piezas, m3 }
}

export function agruparStock(
  rows: StockPlantaRow[],
  clave: (r: StockPlantaRow) => string
): StockGrupo[] {
  const mapa = new Map<string, StockGrupo>()
  for (const r of rows) {
    const k = clave(r)
    const g = mapa.get(k) ?? { clave: k, paquetes: 0, piezas: 0, m3: 0 }
    g.paquetes += 1
    g.piezas += r.piezas
    g.m3 += r.m3
    mapa.set(k, g)
  }
  return Array.from(mapa.values()).sort((a, b) => b.m3 - a.m3 || a.clave.localeCompare(b.clave, 'es-CL'))
}

/** Días transcurridos desde la fecha de producción hasta `hoy` (ambos YYYY-MM-DD). */
export function diasEnPlanta(fecha: string | null, hoy: string): number | null {
  if (!fecha) return null
  const a = Date.parse(`${fecha}T12:00:00Z`)
  const b = Date.parse(`${hoy}T12:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.max(0, Math.round((b - a) / 86_400_000))
}

export function labelFiltroLista(sel: string[], todas: string): string {
  return sel.length === 0 ? todas : sel.join(', ')
}
