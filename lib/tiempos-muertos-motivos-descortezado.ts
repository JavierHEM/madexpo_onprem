/** @deprecated Importar desde `@/lib/tiempos-muertos-motivos`. */
export {
  MOTIVOS_TIEMPO_MUERTO_DESCORTEZADO,
  motivosForMaquina,
} from '@/lib/tiempos-muertos-motivos'

import { MOTIVOS_TIEMPO_MUERTO_DESCORTEZADO } from '@/lib/tiempos-muertos-motivos'

export type MotivoTiempoMuertoDescortezado = (typeof MOTIVOS_TIEMPO_MUERTO_DESCORTEZADO)[number]

export function isMotivoTiempoMuertoDescortezado(value: string): boolean {
  return (MOTIVOS_TIEMPO_MUERTO_DESCORTEZADO as readonly string[]).includes(value)
}
