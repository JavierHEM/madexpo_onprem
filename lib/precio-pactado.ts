export type PrecioPactadoRow = {
  createdAt: Date | string
  precioM3Jas: number
}

/** Precio vigente en una fecha: el último cambio registrado hasta el fin de ese día. */
export function precioPactadoEn(historial: PrecioPactadoRow[], fecha: Date): number {
  const limite = new Date(fecha)
  limite.setHours(23, 59, 59, 999)
  const tope = limite.getTime()
  let elegido = 0
  let elegidoEn = Number.NEGATIVE_INFINITY
  for (const row of historial) {
    const en = new Date(row.createdAt).getTime()
    if (Number.isNaN(en) || en > tope || en < elegidoEn) continue
    elegidoEn = en
    elegido = row.precioM3Jas
  }
  return elegido
}

export function precioPactadoActual(historial: PrecioPactadoRow[]): number {
  return precioPactadoEn(historial, new Date())
}
