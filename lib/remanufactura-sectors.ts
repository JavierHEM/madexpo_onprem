import {
  filterMaquinasByModulo,
  maquinaSectorEmptyHint,
  maquinaSectorForRemanufactura,
} from '@/lib/maquina-sectores'

/** Nombres de referencia histórica (ya no se usan para filtrar; el filtro es el campo sector en Maestros). */
export const REMANUFACTURA_MACHINES_SECTOR1 = [
  'Mesa China',
  'Cepilladora Mormack',
  'Selectiva',
  'Twin seco',
  'Moldurera 2',
] as const

export const REMANUFACTURA_MACHINES_SECTOR2 = ['Moldurera 1', 'Opticut', 'Finger'] as const

export type RemanufacturaSectorId = 1 | 2

export function filterMaquinasForRemanufactura<
  T extends { id: string; nombre: string; sector: string | null; codigo: string | null },
>(machines: T[], sector: RemanufacturaSectorId, selectedMaquinaId?: string | null): T[] {
  return filterMaquinasByModulo(
    machines,
    sector === 1 ? 'remanufactura-1' : 'remanufactura-2',
    selectedMaquinaId
  )
}

export function remanufacturaMachineEmptyHint(sector: RemanufacturaSectorId): string {
  return maquinaSectorEmptyHint(maquinaSectorForRemanufactura(sector))
}

export const REMANUFACTURA_SECTOR1_DESC =
  'Madera seca dimensionada y/o cepillada. Consumo: madera seca bruta. Producción: madera seca dimensionada y/o cepillada.'

export const REMANUFACTURA_SECTOR2_DESC =
  'Madera seca elaborada (sólida / finger). El impregnado (Autoclave) se registra en RE-ASERRIO, no aquí.'

/** Turnos para consumo / ingreso manual (sector 1 y 2). */
export const TURNOS = [
  { value: '1', label: 'Turno 1' },
  { value: '2', label: 'Turno 2' },
  { value: '3', label: 'Turno 3' },
] as const

/** Turnos para producción remanufactura (sector 1 y 2). */
export const TURNOS_PRODUCCION = [
  { value: 'dia', label: 'Día' },
  { value: 'noche', label: 'Noche' },
] as const

/** Normaliza valor guardado (incluye legacy 1/2/3) al catálogo de producción. */
export function normalizeTurnoProduccionValue(turno: string | null | undefined): string {
  if (!turno?.trim()) return 'dia'
  const t = turno.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (t === 'dia' || t === '1') return 'dia'
  if (t === 'noche' || t === '2' || t === '3') return 'noche'
  return turno.trim()
}

export function labelTurnoRemanufacturaProduccion(turno: string | null | undefined): string {
  const v = normalizeTurnoProduccionValue(turno)
  if (v === 'dia') return 'Día'
  if (v === 'noche') return 'Noche'
  const trimmed = turno?.trim()
  return trimmed || '—'
}
