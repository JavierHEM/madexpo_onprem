/** Fila de producción descortezado para listados y resúmenes (plain JSON desde servidor). */
export type DescortezadoProductionRow = {
  id: string
  fecha: string
  maquinaId: string | null
  total: number
  mts3: string
  /** Rechazo manual (m³ JAS) sin detalle por trozo — columna m3_rechazo_otros. */
  m3RechazoManual: string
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
