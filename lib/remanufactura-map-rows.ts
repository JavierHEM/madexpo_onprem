import type {
  RemanufacturaSectorConsumoRow,
  RemanufacturaSectorProduccionRow,
} from '@/lib/types/remanufactura-rows'

export function mapRemanufacturaConsumoRows(
  raw: {
    id: unknown
    correlativo: string | null
    fecha: Date | string
    turno: string | null
    maquinaId: unknown
    observaciones: string | null
    total: number
    mts3: unknown
    movimiento: string
    maquina: { nombre: string } | null
    entradas: {
      cantidad: number
      mts3: unknown
      aserrioPaqueteId: unknown
      aserrioPaquete: { etiqueta: string; codigoQr: string }
    }[]
    detalles: {
      productoId: unknown | null
      numeroPaquetes: number | null
      producto: { nombre: string } | null
    }[]
  }[]
): RemanufacturaSectorConsumoRow[] {
  return raw.map((r) => {
    const fechaIso = typeof r.fecha === 'string' ? r.fecha : r.fecha.toISOString()
    const d0 = r.detalles[0]
    const isManual =
      r.movimiento === 'consumo' && !!d0 && d0.productoId != null

    if (isManual && d0) {
      return {
        id: String(r.id),
        correlativo: r.correlativo,
        fecha: fechaIso,
        turno: r.turno,
        maquinaId: String(r.maquinaId),
        maquinaNombre: r.maquina?.nombre ?? null,
        modo: 'manual',
        productoId: String(d0.productoId),
        productoNombre: d0.producto?.nombre ?? null,
        totalPiezas: r.total,
        numeroPaquetes: d0.numeroPaquetes,
        mts3: String(r.mts3),
        observaciones: r.observaciones,
        entradas: [],
      }
    }

    if (r.entradas.length > 0) {
      return {
      id: String(r.id),
      correlativo: r.correlativo,
      fecha: fechaIso,
      turno: r.turno,
      maquinaId: String(r.maquinaId),
      maquinaNombre: r.maquina?.nombre ?? null,
      modo: 'qr',
      productoId: null,
      productoNombre: null,
      totalPiezas: r.total,
      numeroPaquetes: r.entradas.length > 0 ? r.entradas.length : null,
      mts3: String(r.mts3),
      observaciones: r.observaciones,
        entradas: r.entradas.map((e) => ({
          aserrioPaqueteId: String(e.aserrioPaqueteId),
          cantidad: e.cantidad,
          mts3: String(e.mts3),
          paquete: {
            etiqueta: e.aserrioPaquete.etiqueta,
            codigoQr: e.aserrioPaquete.codigoQr,
          },
        })),
      }
    }

    return {
      id: String(r.id),
      correlativo: r.correlativo,
      fecha: fechaIso,
      turno: r.turno,
      maquinaId: String(r.maquinaId),
      maquinaNombre: r.maquina?.nombre ?? null,
      modo: 'manual',
      productoId: null,
      productoNombre: '—',
      totalPiezas: r.total,
      numeroPaquetes: null,
      mts3: String(r.mts3),
      observaciones: r.observaciones,
      entradas: [],
    }
  })
}

export function mapRemanufacturaProduccionRows(
  raw: {
    id: unknown
    correlativo: string | null
    fecha: Date | string
    turno: string | null
    total: number
    mts3: unknown
    maquinaId: unknown
    maquina: { nombre: string } | null
    detalles: {
      id: unknown
      cantidad: number
      mts3: unknown
      productoId: unknown | null
      numeroPaquetes: number | null
      producto: { nombre: string; piezasPorPaquete: number | null } | null
    }[]
    paquetes: {
      id: unknown
      remanufacturaDetalleId: unknown | null
      codigoQr: string
      etiqueta: string
      cantidadPiezas: number
      fecha?: string | Date | null
      hora?: string | Date | null
    }[]
  }[]
): RemanufacturaSectorProduccionRow[] {
  return raw.map((r) => {
    const detalles = r.detalles || []
    const primerDetalle = detalles[0]
    const totalPiezas = detalles.reduce((sum, d) => sum + (d.cantidad || 0), 0) || r.total || 0
    const piezasPorPaquete = primerDetalle?.producto?.piezasPorPaquete ?? null
    const diferencia = piezasPorPaquete != null ? piezasPorPaquete - totalPiezas : null
    const detId = primerDetalle ? String(primerDetalle.id) : null
    const paquete =
      detId && r.paquetes?.length
        ? r.paquetes.find((p) => String(p.remanufacturaDetalleId) === detId) ?? r.paquetes[0]
        : r.paquetes?.[0] ?? null

    const fechaIso = typeof r.fecha === 'string' ? r.fecha : r.fecha.toISOString()

    return {
      id: String(r.id),
      correlativo: r.correlativo,
      fecha: fechaIso,
      turno: r.turno,
      mts3: String(r.mts3),
      maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
      maquina: r.maquina?.nombre ?? null,
      productoId: primerDetalle?.productoId != null ? String(primerDetalle.productoId) : null,
      productoNombre: primerDetalle?.producto?.nombre ?? null,
      piezasPorPaquete,
      totalPiezas,
      numeroPaquetes: primerDetalle?.numeroPaquetes ?? null,
      diferencia,
      paqueteId: paquete ? String(paquete.id) : null,
      paquete: paquete
        ? {
            codigoQr: paquete.codigoQr,
            etiqueta: paquete.etiqueta,
            cantidadPiezas: paquete.cantidadPiezas,
            fecha: paquete.fecha != null ? String(paquete.fecha) : null,
            hora: paquete.hora != null ? String(paquete.hora) : null,
          }
        : null,
    }
  })
}
