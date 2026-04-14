/** Fila de producción descortezado para listados y resúmenes (plain JSON desde servidor). */
export type DescortezadoProductionRow = {
  id: string
  fecha: string
  maquinaId: string | null
  total: number
  mts3: string
  maquina: { nombre: string } | null
  detalles: {
    trozoId: string
    cantidad: number
    cantidadRechazo: number
    mts3: string
    mts3Rechazo: string
    trozo: { medida: string; nombre: string; mts3: string } | null
  }[]
}
