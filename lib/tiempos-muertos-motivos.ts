/** Catálogos de motivos de tiempo muerto por familia de máquina (Madexpo).
 * ASERRADERO: texto libre a petición operativa — no tiene catálogo.
 */
export type MotivoFamilia =
  | 'descortezador'
  | 'cuadruple'
  | 'mesa-china'
  | 'twin-seco'
  | 'twin-verde'
  | 'weining-1'
  | 'weining-2'

const MOTIVOS_DESCORTEZADOR = [
  "BUZON LLENO",
  "CADENA SALE DE SPLOKER",
  "CAMBIO DE TURNOS",
  "CONFIGURACION",
  "DETENCION NO ASIGNADA",
  "FALLA AIRE PULMONES",
  "FALLA CADENA DE SALIDA",
  "FALLA CONECTORES DE AIRE",
  "FALLA CORREAS",
  "FALLA ELECTRICA",
  "FALLA ENCODER",
  "FALLA LUBRICACION",
  "FALLA MESA 2",
  "FALLA MESA DE ENTRADA",
  "FALLA MESA DE SUBIDA",
  "FALLA PATEADORES",
  "FALLA REDUCTOR",
  "LEVANTAMIENTO DE PLATINA",
  "LIMNPIEZA DE CORREAS",
  "LIMPIEZA",
  "LIMPIEZA DE CORREAS",
  "LUBRICACION DE DESCORTEZADO",
  "LUBRICACION DESCORTEZADOR",
  "MANTENCION DESCORTEZADOR",
  "MESA SIN TROZOS",
  "MESAS SIN TROZOS",
  "ROTURA CADENA",
  "SIN GRUA",
  "SIN TROZOS",
  "TROZO ATRAVESADO",
] as const

const MOTIVOS_CUADRUPLE = [
  "AJUSTE DE HUINCHAS",
  "AJUSTE DE MAQUINA",
  "AJUSTE DE MEDIDAS",
  "AJUSTE MAQUINA",
  "AJUSTES DE MAQUINA",
  "CAMBIO DE GUIAS",
  "CAMBIO DE HUINCHAS",
  "CAMBIO DE MEDIDAS",
  "CAMBIO MEDIDA",
  "CORTE DE HUINCHAS",
  "DETENCION PROGRAMADA",
  "DETENCION PROGRAMADA (OPERFATIVO DE VACUNACION)",
  "FALLA ELECTRICA",
  "FALLA MECANICA",
  "FALTA DE GRUA",
  "FALTA GRUA",
  "FALTA PERSONAL",
  "LIMPIEZA DE MAQUINA",
  "LIMPIEZA MAQUINA",
  "SILO LLENO",
  "SIN MADERA",
] as const

const MOTIVOS_MESA_CHINA = [
  "AJUSTE DE MAQUINA",
  "AJUSTE DE MEDIDAS",
  "ATASCO DE MADERA",
  "CAMBIO DE MEDIDAS",
  "CAMIBIO DE MEDIDAS",
  "FALLA ELECTRICA",
  "FALLA MECANICA",
  "FALLA MECANICA (FALLA ABATIBLE)",
  "FALTA DE GRUA",
  "FALTA DE PERSONAL",
  "FALTA GRUA",
  "FALTA MADERA",
  "FALTA PERSONAL",
  "LIMPIEZA DE MAQUINA",
  "MESA LLENA",
  "REUNION/CHARLA",
  "SILO LLENO",
] as const

const MOTIVOS_TWIN_SECO = [
  "AJUSTE DE HUINCHAS",
  "AJUSTE DE MAQUINA",
  "AJUSTE DE MEDIDAS",
  "CAMBIO DE GUIAS",
  "CAMBIO DE HUINCHAS",
  "CAMBIO DE MEDIDAS",
  "CAMBIO MEDIDA",
  "CORTE DE HUINCHAS",
  "DETENCION PROGRAMADA",
  "FALLA COMPRESOR",
  "FALLA ELECTRICA",
  "FALLA ELECTRICA (CORTE DE LUZ)",
  "FALLA MECANICA",
  "FALTA GRUA",
  "FALTA MADERA",
  "FALTA PERSONAL",
  "LIMPIEZA DE MAQUINA",
  "LIMPIEZA MAQUINA",
  "SILO LLENO",
  "SIN MADERA",
] as const

const MOTIVOS_TWIN_VERDE = [
  "AJUSTE DE HUINCHAS",
  "AJUSTE DE MAQUINA",
  "AJUSTED DE HUINCHAS",
  "AJUSTES DE HUINCHA",
  "CAMBIO DE HUINCHAS",
  "CAMBIO DE MEDIDAS",
  "CAMBIO MEDIDA",
  "DETENCION PROGRAMADA (POR EMPALILLADO EN MESA)",
  "FALLA ELECTRICA",
  "FALLA ELECTRICA (CORTE DE LUZ)",
  "FALLA MECANICA",
  "FALLA MECANICA (RODAMIENTOS ROTOS)",
  "FALTA GRUA",
  "LIMPIEZA DE MAQUINA",
  "SILO LLENO",
  "SIN MADERA",
] as const

const MOTIVOS_WEINING_1 = [
  "CAMBIO AJUSTE DE PRODUCTO",
  "DETENCION PROGRAMADA",
  "FALLA MECANICA",
  "LIMPIEZA DE MAQUINA",
  "SILO LLENO",
  "SIN MADERA",
] as const

const MOTIVOS_WEINING_2 = [
  "CAMBIO /AJUSTE DE PRODUCTO",
  "CAMBIO AJUSTE DE PRODUCTO",
  "CAMBIO AJUSTE PRODUCTO",
  "CAMBIO DE CABEZAL",
  "CAMBIO/AJUSTE DE PRODUCTO",
  "DETENCION PROGRAMADA",
  "DETENCION TECNICA",
  "FALLA ELECTRICA",
  "FALLA ELECTRICA (CORTE DE LUZ)",
  "FALLA MECANICA",
  "FALTA GRUA",
  "LIMPIEZA DE MAQUINA",
  "LIMPIEZA MAQUINA",
  "SILO LLENO",
  "SIN MADERA",
] as const


const BY_FAMILIA: Record<MotivoFamilia, readonly string[]> = {
  descortezador: MOTIVOS_DESCORTEZADOR,
  cuadruple: MOTIVOS_CUADRUPLE,
  'mesa-china': MOTIVOS_MESA_CHINA,
  'twin-seco': MOTIVOS_TWIN_SECO,
  'twin-verde': MOTIVOS_TWIN_VERDE,
  'weining-1': MOTIVOS_WEINING_1,
  'weining-2': MOTIVOS_WEINING_2,
}

function normalizeKey(s: string): string {
  return s
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Resuelve familia de catálogo. Null = texto libre (p. ej. aserradero). */
export function resolveMotivoFamilia(
  maquinaNombre: string | null | undefined,
  modulo?: string | null
): MotivoFamilia | null {
  const n = normalizeKey(maquinaNombre ?? '')

  if (n) {
    if (/\bASERR/.test(n)) return null
    if (n.includes('DESCORTE')) return 'descortezador'
    if (n.includes('CUADRUPLE')) return 'cuadruple'
    if (n.includes('MESA CHINA') || n.includes('MESA-CHINA')) return 'mesa-china'
    if (n.includes('TWIN') && n.includes('SECO')) return 'twin-seco'
    if (n.includes('TWIN') && n.includes('VERDE')) return 'twin-verde'
    if (n.includes('WEINING') || n.includes('WEINIG')) {
      if (/\b2\b|\bII\b/.test(n)) return 'weining-2'
      if (/\b1\b|\bI\b/.test(n)) return 'weining-1'
    }
  }

  if (modulo === 'descortezado') return 'descortezador'
  return null
}

export function motivosForFamilia(familia: MotivoFamilia | null): readonly string[] | null {
  if (!familia) return null
  return BY_FAMILIA[familia]
}

export function motivosForMaquina(
  maquinaNombre: string | null | undefined,
  modulo?: string | null
): readonly string[] | null {
  return motivosForFamilia(resolveMotivoFamilia(maquinaNombre, modulo))
}

/** Alias histórico (descortezado). */
export const MOTIVOS_TIEMPO_MUERTO_DESCORTEZADO = MOTIVOS_DESCORTEZADOR
