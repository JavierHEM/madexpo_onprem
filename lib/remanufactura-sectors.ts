/** Nombres esperados en Maestros → Máquinas (coincidencia parcial, sin distinguir mayúsculas). */

export const REMANUFACTURA_MACHINES_SECTOR1 = [
  'Mesa China',
  'Cepilladora Mormack',
  'Selectiva',
  'Twin seco',
  'Moldurera 2',
] as const

/** Sector 2: sin Autoclave/impregnación (eso se registra en RE-ASERRIO). */
export const REMANUFACTURA_MACHINES_SECTOR2 = ['Moldurera 1', 'Opticut', 'Finger'] as const

export type RemanufacturaSectorId = 1 | 2

export function matchMachineName(allowed: readonly string[], nombre: string): boolean {
  const n = nombre.trim().toLowerCase()
  return allowed.some((a) => {
    const t = a.trim().toLowerCase()
    return n === t || n.includes(t) || t.includes(n)
  })
}

export function filterMaquinasByRemanufacturaSector<
  T extends { id: string; nombre: string; sector: string | null; codigo: string | null },
>(machines: T[], sector: RemanufacturaSectorId): T[] {
  const allowed = sector === 1 ? REMANUFACTURA_MACHINES_SECTOR1 : REMANUFACTURA_MACHINES_SECTOR2
  return machines.filter((m) => matchMachineName(allowed, m.nombre))
}

export const REMANUFACTURA_SECTOR1_DESC =
  'Madera seca dimensionada y/o cepillada. Consumo: madera seca bruta. Producción: madera seca dimensionada y/o cepillada.'

export const REMANUFACTURA_SECTOR2_DESC =
  'Madera seca elaborada (sólida / finger). El impregnado (Autoclave) se registra en RE-ASERRIO, no aquí.'

export const TURNOS = [
  { value: '1', label: 'Turno 1' },
  { value: '2', label: 'Turno 2' },
  { value: '3', label: 'Turno 3' },
] as const
