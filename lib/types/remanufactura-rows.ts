export type RemanufacturaSectorConsumoRow = {
  id: string
  correlativo: string | null
  fecha: string
  turno: string | null
  maquinaId: string
  maquinaNombre: string | null
  modo: 'manual' | 'qr'
  productoId: string | null
  productoNombre: string | null
  totalPiezas: number
  numeroPaquetes: number | null
  mts3: string
  observaciones: string | null
  entradas: {
    aserrioPaqueteId: string
    cantidad: number
    mts3: string
    paquete: { etiqueta: string; codigoQr: string }
  }[]
}

export type RemanufacturaSectorProduccionRow = {
  id: string
  correlativo: string | null
  fecha: string
  turno: string | null
  mts3: string
  maquinaId: string | null
  maquina: string | null
  productoId: string | null
  productoNombre: string | null
  piezasPorPaquete: number | null
  totalPiezas: number
  numeroPaquetes: number | null
  diferencia: number | null
  paqueteId: string | null
  paquete: {
    codigoQr: string
    etiqueta: string
    cantidadPiezas: number
    fecha?: string | null
    hora?: string | null
  } | null
}
