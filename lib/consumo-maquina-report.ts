/**
 * Reporte de consumo y rendimiento por máquina (lógica pura, sin base de datos).
 *
 * Cada fila es un movimiento de una máquina en un día:
 *   - Consumo: lo que entra a la máquina (trozos en descortezado y aserradero; paquetes o productos en
 *     re-aserrío y remanufacturas).
 *   - Producción: lo que sale (trozo descortezado útil, productos de aserradero, re-aserrío y remanufacturas).
 * Rendimiento = m³ producidos / m³ consumidos.
 */

export const PROCESOS_CONSUMO = [
  'Descortezado',
  'Aserradero',
  'Re-aserrío',
  'Remanufactura S1',
  'Remanufactura S2',
] as const

export type ProcesoConsumo = (typeof PROCESOS_CONSUMO)[number]

export type TipoMovimiento = 'Consumo' | 'Producción'

export type MovimientoMaquinaRow = {
  tipo: TipoMovimiento
  /** YYYY-MM-DD */
  fecha: string
  turno: string | null
  proceso: ProcesoConsumo
  maquinaId: string | null
  maquina: string
  maquinaCodigo: string | null
  /** Trozo, Paquete aserradero, Producto, Trozo descortezado… */
  origen: string
  producto: string
  codigoSoftland: string | null
  medida: string | null
  centroCostoCodigo: string | null
  centroCostoNombre: string | null
  piezas: number
  m3: number
  /** Correlativo, código QR del paquete u otra referencia del registro. */
  referencia: string | null
  /** Paquetes generados por la línea (solo producción con etiqueta QR). */
  paquetes?: number
}

export const SIN_CENTRO_COSTO = 'Sin centro de costo'

export type ConsumoMaquinaFiltros = {
  fechaDesde: string
  fechaHasta: string
  proceso: ProcesoConsumo | null
  /** Vacío = todas las máquinas. */
  maquinaIds: string[]
  /** Código de centro de costo; SIN_CENTRO_COSTO filtra los movimientos sin centro. */
  centroCosto: string | null
}

export type ResumenMaquinaRow = {
  proceso: ProcesoConsumo
  maquina: string
  maquinaCodigo: string | null
  piezasConsumo: number
  m3Consumo: number
  piezasProduccion: number
  m3Produccion: number
  /** null cuando no hubo consumo registrado en la máquina. */
  rendimiento: number | null
}

export type ResumenProcesoRow = {
  proceso: ProcesoConsumo
  m3Consumo: number
  m3Produccion: number
  rendimiento: number | null
}

export type ResumenCentroCostoRow = {
  centroCosto: string
  tipo: TipoMovimiento
  piezas: number
  m3: number
}

export type ConsumoMaquinaReport = {
  filtros: ConsumoMaquinaFiltros
  consumos: MovimientoMaquinaRow[]
  producciones: MovimientoMaquinaRow[]
  porMaquina: ResumenMaquinaRow[]
  porProceso: ResumenProcesoRow[]
  porCentroCosto: ResumenCentroCostoRow[]
  totales: {
    registrosConsumo: number
    registrosProduccion: number
    piezasConsumo: number
    m3Consumo: number
    piezasProduccion: number
    m3Produccion: number
    /**
     * Solo con un proceso filtrado. Con todos los procesos no se calcula: son etapas en cadena (el trozo
     * descortezado vuelve a consumirse en aserradero) y el cociente global no representa nada.
     */
    rendimiento: number | null
  }
}

export function etiquetaCentroCosto(row: Pick<MovimientoMaquinaRow, 'centroCostoCodigo' | 'centroCostoNombre'>): string {
  if (!row.centroCostoCodigo && !row.centroCostoNombre) return SIN_CENTRO_COSTO
  return [row.centroCostoCodigo, row.centroCostoNombre].filter(Boolean).join(' - ')
}

/** null si falta consumo o producción: el cociente no tendría sentido (p. ej. la máquina que solo consume). */
function rendimiento(producido: number, consumido: number): number | null {
  return consumido > 0 && producido > 0 ? producido / consumido : null
}

const ordenProceso = new Map(PROCESOS_CONSUMO.map((p, i) => [p, i]))

function compararFilas(a: MovimientoMaquinaRow, b: MovimientoMaquinaRow): number {
  return (
    a.fecha.localeCompare(b.fecha) ||
    (ordenProceso.get(a.proceso) ?? 0) - (ordenProceso.get(b.proceso) ?? 0) ||
    a.maquina.localeCompare(b.maquina, 'es-CL') ||
    a.producto.localeCompare(b.producto, 'es-CL')
  )
}

function pasaFiltros(row: MovimientoMaquinaRow, f: ConsumoMaquinaFiltros): boolean {
  if (f.fechaDesde && row.fecha < f.fechaDesde) return false
  if (f.fechaHasta && row.fecha > f.fechaHasta) return false
  if (f.proceso && row.proceso !== f.proceso) return false
  if (f.maquinaIds.length > 0 && !(row.maquinaId && f.maquinaIds.includes(row.maquinaId))) return false
  if (f.centroCosto) {
    if (f.centroCosto === SIN_CENTRO_COSTO) {
      if (row.centroCostoCodigo || row.centroCostoNombre) return false
    } else if (row.centroCostoCodigo !== f.centroCosto) return false
  }
  return true
}

export function buildConsumoMaquinaReport(
  rows: MovimientoMaquinaRow[],
  filtros: ConsumoMaquinaFiltros
): ConsumoMaquinaReport {
  const filtradas = rows.filter((r) => pasaFiltros(r, filtros)).sort(compararFilas)
  const consumos = filtradas.filter((r) => r.tipo === 'Consumo')
  const producciones = filtradas.filter((r) => r.tipo === 'Producción')

  const maquinas = new Map<string, ResumenMaquinaRow>()
  const procesos = new Map<ProcesoConsumo, ResumenProcesoRow>()
  const centros = new Map<string, ResumenCentroCostoRow>()

  for (const r of filtradas) {
    const keyMaq = `${r.proceso}|${r.maquinaId ?? r.maquina}`
    const maq = maquinas.get(keyMaq) ?? {
      proceso: r.proceso,
      maquina: r.maquina,
      maquinaCodigo: r.maquinaCodigo,
      piezasConsumo: 0,
      m3Consumo: 0,
      piezasProduccion: 0,
      m3Produccion: 0,
      rendimiento: null,
    }
    const proc = procesos.get(r.proceso) ?? { proceso: r.proceso, m3Consumo: 0, m3Produccion: 0, rendimiento: null }
    if (r.tipo === 'Consumo') {
      maq.piezasConsumo += r.piezas
      maq.m3Consumo += r.m3
      proc.m3Consumo += r.m3
    } else {
      maq.piezasProduccion += r.piezas
      maq.m3Produccion += r.m3
      proc.m3Produccion += r.m3
    }
    maquinas.set(keyMaq, maq)
    procesos.set(r.proceso, proc)

    const cc = etiquetaCentroCosto(r)
    const keyCc = `${cc}|${r.tipo}`
    const c = centros.get(keyCc) ?? { centroCosto: cc, tipo: r.tipo, piezas: 0, m3: 0 }
    c.piezas += r.piezas
    c.m3 += r.m3
    centros.set(keyCc, c)
  }

  const porMaquina = Array.from(maquinas.values())
    .map((m) => ({ ...m, rendimiento: rendimiento(m.m3Produccion, m.m3Consumo) }))
    .sort(
      (a, b) =>
        (ordenProceso.get(a.proceso) ?? 0) - (ordenProceso.get(b.proceso) ?? 0) ||
        a.maquina.localeCompare(b.maquina, 'es-CL')
    )
  const porProceso = Array.from(procesos.values())
    .map((p) => ({ ...p, rendimiento: rendimiento(p.m3Produccion, p.m3Consumo) }))
    .sort((a, b) => (ordenProceso.get(a.proceso) ?? 0) - (ordenProceso.get(b.proceso) ?? 0))
  const porCentroCosto = Array.from(centros.values()).sort(
    (a, b) =>
      Number(a.centroCosto === SIN_CENTRO_COSTO) - Number(b.centroCosto === SIN_CENTRO_COSTO) ||
      a.centroCosto.localeCompare(b.centroCosto, 'es-CL') ||
      a.tipo.localeCompare(b.tipo, 'es-CL')
  )

  const suma = (arr: MovimientoMaquinaRow[], k: 'piezas' | 'm3') => arr.reduce((s, r) => s + r[k], 0)
  const m3Consumo = suma(consumos, 'm3')
  const m3Produccion = suma(producciones, 'm3')

  return {
    filtros,
    consumos,
    producciones,
    porMaquina,
    porProceso,
    porCentroCosto,
    totales: {
      registrosConsumo: consumos.length,
      registrosProduccion: producciones.length,
      piezasConsumo: suma(consumos, 'piezas'),
      m3Consumo,
      piezasProduccion: suma(producciones, 'piezas'),
      m3Produccion,
      rendimiento: filtros.proceso ? rendimiento(m3Produccion, m3Consumo) : null,
    },
  }
}

export function formatRendimiento(r: number | null): string {
  if (r == null) return '—'
  return `${(r * 100).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
}
