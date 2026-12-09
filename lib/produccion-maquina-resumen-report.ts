/**
 * Resumen de producción por máquina para todas las áreas (lógica pura, sin base de datos).
 * Usa las filas de producción del reporte de consumo por máquina (getConsumoMaquinaData).
 */
import { formatDateCL } from '@/lib/date'
import { PROCESOS_CONSUMO, type MovimientoMaquinaRow, type ProcesoConsumo } from '@/lib/consumo-maquina-report'

/** Proceso null = todos; maquinaIds vacío = todas. */
export type ResumenProduccionFiltros = {
  fechaDesde: string
  fechaHasta: string
  proceso: ProcesoConsumo | null
  maquinaIds: string[]
}

export type ResumenProduccionMaquinaRow = {
  proceso: ProcesoConsumo
  maquina: string
  codigo: string
  registros: number
  piezas: number
  m3: number
  paquetes: number
}

export type ResumenProduccionReport = {
  filas: ResumenProduccionMaquinaRow[]
  totales: {
    registros: number
    piezas: number
    paquetes: number
    /**
     * Solo cuando todas las filas son de un mismo proceso. Sumar m³ de etapas distintas no tiene sentido:
     * el trozo descortezado vuelve a contarse al producir en aserradero, y así sucesivamente.
     */
    m3: number | null
  }
  /** Filas de producción ya filtradas (para gráficos). */
  movimientos: MovimientoMaquinaRow[]
}

/** Proceso que corresponde al sector de una máquina en maestros (null si no produce en estos procesos). */
export function procesoDeSector(sector: string): ProcesoConsumo | null {
  if ((PROCESOS_CONSUMO as readonly string[]).includes(sector)) return sector as ProcesoConsumo
  return /descort/i.test(sector) ? 'Descortezado' : null
}

export type OpcionMaquinaProceso = { value: string; label: string; grupo: ProcesoConsumo }

/**
 * Opciones del filtro de máquinas para un proceso (o todos): las de maestros cuyo sector corresponde al
 * proceso, más las que registraron movimientos en él (una máquina puede trabajar fuera de su sector).
 * Así la lista no queda vacía en períodos sin movimientos.
 */
export function opcionesMaquinaPorProceso(
  maquinas: { id: string; nombre: string; sector: string }[],
  rows: { maquinaId: string | null; maquina: string; proceso: ProcesoConsumo }[],
  filtro: ProcesoConsumo | null
): OpcionMaquinaProceso[] {
  const mapa = new Map<string, OpcionMaquinaProceso>()
  for (const m of maquinas) {
    const p = procesoDeSector(m.sector)
    if (!p || (filtro && p !== filtro)) continue
    mapa.set(m.id, { value: m.id, label: m.nombre, grupo: p })
  }
  for (const r of rows) {
    if (!r.maquinaId || mapa.has(r.maquinaId)) continue
    if (filtro && r.proceso !== filtro) continue
    mapa.set(r.maquinaId, { value: r.maquinaId, label: r.maquina, grupo: r.proceso })
  }
  return Array.from(mapa.values()).sort(
    (a, b) =>
      PROCESOS_CONSUMO.indexOf(a.grupo) - PROCESOS_CONSUMO.indexOf(b.grupo) || a.label.localeCompare(b.label, 'es-CL')
  )
}

/** Descortezado entrega trozos (m³ JAS, 4 decimales); el resto, madera aserrada (3 decimales). */
export function esM3Jas(proceso: ProcesoConsumo): boolean {
  return proceso === 'Descortezado'
}

export function buildResumenProduccionReport(
  rows: MovimientoMaquinaRow[],
  filtros: ResumenProduccionFiltros
): ResumenProduccionReport {
  const maquinas = new Set(filtros.maquinaIds)
  const movimientos = rows.filter((r) => {
    if (r.tipo !== 'Producción') return false
    if (filtros.fechaDesde && r.fecha < filtros.fechaDesde) return false
    if (filtros.fechaHasta && r.fecha > filtros.fechaHasta) return false
    if (filtros.proceso && r.proceso !== filtros.proceso) return false
    if (maquinas.size > 0 && !(r.maquinaId && maquinas.has(r.maquinaId))) return false
    return true
  })

  const grupos = new Map<string, ResumenProduccionMaquinaRow>()
  for (const r of movimientos) {
    const key = `${r.proceso}|${r.maquinaId ?? r.maquina}`
    let g = grupos.get(key)
    if (!g) {
      g = { proceso: r.proceso, maquina: r.maquina, codigo: r.maquinaCodigo ?? '—', registros: 0, piezas: 0, m3: 0, paquetes: 0 }
      grupos.set(key, g)
    }
    g.registros += 1
    g.piezas += r.piezas
    g.m3 += r.m3
    g.paquetes += r.paquetes ?? 0
  }

  const orden = (p: ProcesoConsumo) => PROCESOS_CONSUMO.indexOf(p)
  const filas = Array.from(grupos.values()).sort(
    (a, b) => orden(a.proceso) - orden(b.proceso) || a.maquina.localeCompare(b.maquina, 'es-CL')
  )

  const procesos = new Set(filas.map((f) => f.proceso))
  const totales = filas.reduce(
    (acc, f) => ({
      registros: acc.registros + f.registros,
      piezas: acc.piezas + f.piezas,
      paquetes: acc.paquetes + f.paquetes,
      m3: acc.m3 === null ? null : acc.m3 + f.m3,
    }),
    { registros: 0, piezas: 0, paquetes: 0, m3: procesos.size <= 1 ? 0 : null } as ResumenProduccionReport['totales']
  )

  return { filas, totales, movimientos }
}

export function describirFiltrosResumenProduccion(proceso: ProcesoConsumo | null, maquinas: string[]): string {
  return `Proceso: ${proceso ?? 'todos'} · Máquinas: ${maquinas.length === 0 ? 'todas' : maquinas.join(', ')}`
}

export function periodoResumenProduccion(desde: string, hasta: string): string {
  if (desde && hasta) return `Producción del ${formatDateCL(desde)} al ${formatDateCL(hasta)}`
  if (desde) return `Producción desde ${formatDateCL(desde)}`
  if (hasta) return `Producción hasta ${formatDateCL(hasta)}`
  return 'Producción — sin rango de fechas'
}

export function nombreArchivoResumenProduccion(filtros: ResumenProduccionFiltros, extension: 'xlsx' | 'pdf'): string {
  const proceso = filtros.proceso
    ? filtros.proceso
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
    : 'todas_las_areas'
  return `resumen_produccion_maquina_${proceso}_${filtros.fechaDesde}_${filtros.fechaHasta}.${extension}`
}
