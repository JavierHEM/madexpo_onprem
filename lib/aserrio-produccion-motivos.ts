/** Motivos cuando la cantidad de piezas es menor que piezas por paquete (aserradero producción). */
export const ASERRIO_PRODUCCION_MOTIVOS = [
  'Pedido especial',
  'No hay madera',
  'Maquina detenida',
] as const

export type AserrioProduccionMotivo = (typeof ASERRIO_PRODUCCION_MOTIVOS)[number]

export function isAserrioProduccionMotivo(value: string): value is AserrioProduccionMotivo {
  return (ASERRIO_PRODUCCION_MOTIVOS as readonly string[]).includes(value)
}

export function parseAserrioProduccionMotivo(raw: string | undefined | null): AserrioProduccionMotivo | null {
  const v = raw?.trim()
  if (!v || !isAserrioProduccionMotivo(v)) return null
  return v
}
