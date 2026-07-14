/** Sectores operativos de máquinas (maestros → Máquinas). */

export const MAQUINA_SECTORES = [
  'Aserradero',
  'Re-aserrío',
  'Cámara de secado',
  'Remanufactura S1',
  'Remanufactura S2',
] as const

export type MaquinaSector = (typeof MAQUINA_SECTORES)[number]

/** Módulos que muestran un selector de máquina filtrado por sector en maestros. */
export type ModuloMaquina =
  | 'aserradero'
  | 'reaserrio'
  | 'camara-secado'
  | 'remanufactura-1'
  | 'remanufactura-2'
  | 'descortezado'

const SECTOR_POR_MODULO: Record<ModuloMaquina, MaquinaSector> = {
  aserradero: 'Aserradero',
  reaserrio: 'Re-aserrío',
  'camara-secado': 'Cámara de secado',
  'remanufactura-1': 'Remanufactura S1',
  'remanufactura-2': 'Remanufactura S2',
  /** Descortezado opera con equipos del área de aserradero en maestros. */
  descortezado: 'Aserradero',
}

/** Normaliza texto libre o valores legacy al catálogo actual. */
export function normalizeMaquinaSector(sector: string | null | undefined): MaquinaSector | null {
  if (!sector?.trim()) return null
  const t = sector.trim()
  const exact = MAQUINA_SECTORES.find((s) => s.toLowerCase() === t.toLowerCase())
  if (exact) return exact

  const u = t.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (u.includes('REM')) {
    if (/\bS\s*2\b/.test(u) || u.includes('SECTOR2') || u.includes('SEC2')) return 'Remanufactura S2'
    if (/\bS\s*1\b/.test(u) || u.includes('SECTOR1') || u.includes('SEC1')) return 'Remanufactura S1'
    return 'Remanufactura S1'
  }
  if ((u.includes('CAM') || u.includes('CÁM')) && u.includes('SEC')) return 'Cámara de secado'
  if ((u.includes('RE') && u.includes('ASERR')) || u.includes('REASERR')) return 'Re-aserrío'
  if (u.includes('ASERR')) return 'Aserradero'

  return null
}

export function isMaquinaSector(value: string): value is MaquinaSector {
  return (MAQUINA_SECTORES as readonly string[]).includes(value)
}

export function maquinaSectorMatches(
  machineSector: string | null | undefined,
  target: MaquinaSector
): boolean {
  return normalizeMaquinaSector(machineSector) === target
}

export function maquinaSectorForModulo(modulo: ModuloMaquina): MaquinaSector {
  return SECTOR_POR_MODULO[modulo]
}

/** Sector de máquina en maestros alineado con Remanufacturas sector 1 / 2. */
export function maquinaSectorForRemanufactura(sector: 1 | 2): MaquinaSector {
  return sector === 1 ? 'Remanufactura S1' : 'Remanufactura S2'
}

export function maquinaSectorLabel(sector: MaquinaSector): string {
  return sector
}

export function maquinaSectorEmptyHint(sector: MaquinaSector): string {
  return `No hay máquinas con sector «${sector}» en Maestros → Máquinas. Asigne el sector correcto a cada equipo.`
}

export type MaquinaConSector = { id: string; nombre: string; sector?: string | null | undefined }

/**
 * Filtra máquinas por el campo sector de maestros (coincidencia exacta tras normalizar).
 * Si `selectedMaquinaId` apunta a una máquina fuera del sector (registro antiguo), se incluye para poder editar.
 */
export function filterMaquinasByMaquinaSector<T extends MaquinaConSector>(
  machines: T[],
  target: MaquinaSector,
  selectedMaquinaId?: string | null
): T[] {
  const matched = machines.filter((m) => maquinaSectorMatches(m.sector, target))
  if (!selectedMaquinaId) return matched
  if (matched.some((m) => m.id === selectedMaquinaId)) return matched
  const extra = machines.find((m) => m.id === selectedMaquinaId)
  return extra ? [extra, ...matched] : matched
}

export function filterMaquinasByModulo<T extends MaquinaConSector>(
  machines: T[],
  modulo: ModuloMaquina,
  selectedMaquinaId?: string | null
): T[] {
  return filterMaquinasByMaquinaSector(machines, maquinaSectorForModulo(modulo), selectedMaquinaId)
}

export type MaquinaOptTiempoMuerto = { id: string; nombre: string }

/** Listado de máquinas para el formulario de tiempos muertos (opcionalmente filtrado por sector del módulo). */
export function maquinasParaTiempoMuerto<T extends MaquinaConSector>(
  machines: T[],
  modulo?: ModuloMaquina,
  selectedMaquinaId?: string | null
): MaquinaOptTiempoMuerto[] {
  const list = modulo
    ? filterMaquinasByModulo(machines, modulo, selectedMaquinaId)
    : machines
  return list.map(({ id, nombre }) => ({ id, nombre }))
}

/** Mismo filtro de sector que tiempos muertos; usado en registro de mermas. */
export const maquinasParaMerma = maquinasParaTiempoMuerto
