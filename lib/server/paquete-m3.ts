/** Volumen m³ desde paquete aserradero (producto o dimensiones). */
export function m3DesdePaquete(
  pak: {
    cantidadPiezas: number
    espesor: unknown
    largo: unknown
    ancho: unknown
    aserrioDetalle: {
      producto: { mts3: unknown } | null
    } | null
  } | null
): number {
  if (!pak) return 0
  const n = pak.cantidadPiezas
  const prod = pak.aserrioDetalle?.producto
  if (prod) {
    return n * parseFloat(String(prod.mts3))
  }
  if (pak.espesor != null && pak.largo != null && pak.ancho != null) {
    const e = Number(pak.espesor)
    const l = Number(pak.largo)
    const a = Number(pak.ancho)
    if (e > 0 && l > 0 && a > 0) {
      const volPieza = (e / 1000) * (l / 1000) * (a / 1000)
      return volPieza * n
    }
  }
  return 0
}
