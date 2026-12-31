import type {
  InventarioTomaConsolidadoRow,
  InventarioTomaDetalle,
  InventarioTomaLineaRow,
  InventarioTomaListRow,
} from '@/lib/inventario-tomas-types'

export type InventarioTomaUiLine =
  | {
      key: string
      tipo: 'qr'
      codigoQr: string
      origenPaquete: 'aserradero' | 're_aserrío' | 'remanufactura'
      productoId: string
      productoNombre: string
      cantidadPiezas: number
      aserrioPaqueteId: string | null
      reaserrioPaqueteId: string | null
      remanufacturaPaqueteId: string | null
    }
  | {
      key: string
      tipo: 'manual'
      productoId: string
      productoNombre: string
      cantidadPiezas: number
    }

type DbLineaForEdit = {
  id: bigint | string
  tipo: string
  cantidadPiezas: number
  codigoQr: string | null
  origenPaquete: string | null
  productoId: bigint | string | null
  producto: { nombre: string } | null
  aserrioPaqueteId: bigint | string | null
  reaserrioPaqueteId: bigint | string | null
  remanufacturaPaqueteId: bigint | string | null
}

export function mapDbLineasToUi(lineas: DbLineaForEdit[]): InventarioTomaUiLine[] {
  return lineas.map((l) => {
    const key = String(l.id)
    const productoId = l.productoId != null ? String(l.productoId) : ''
    const productoNombre = l.producto?.nombre ?? ''
    if (l.tipo === 'qr') {
      const origen = l.origenPaquete
      const origenPaquete =
        origen === 'aserradero' || origen === 're_aserrío' || origen === 'remanufactura'
          ? origen
          : 'aserradero'
      return {
        key,
        tipo: 'qr' as const,
        codigoQr: l.codigoQr ?? '',
        origenPaquete,
        productoId,
        productoNombre,
        cantidadPiezas: l.cantidadPiezas,
        aserrioPaqueteId: l.aserrioPaqueteId != null ? String(l.aserrioPaqueteId) : null,
        reaserrioPaqueteId: l.reaserrioPaqueteId != null ? String(l.reaserrioPaqueteId) : null,
        remanufacturaPaqueteId:
          l.remanufacturaPaqueteId != null ? String(l.remanufacturaPaqueteId) : null,
      }
    }
    return {
      key,
      tipo: 'manual' as const,
      productoId,
      productoNombre,
      cantidadPiezas: l.cantidadPiezas,
    }
  })
}

type TomaListRaw = {
  id: bigint | string
  fechaInventario: Date | string
  responsableNombre: string
  createdAt: Date | string
  sector: { id: bigint | string; nombre: string }
  subsector: { id: bigint | string; nombre: string }
  lineas: { id: bigint | string; tipo: string; cantidadPiezas: number }[]
  consolidado: { piezasTotales: number; productoId: bigint | string }[]
}

export function mapInventarioTomaListRow(r: TomaListRaw): InventarioTomaListRow {
  const totalPiezas = r.consolidado.reduce((s, c) => s + c.piezasTotales, 0)
  return {
    id: String(r.id),
    fechaInventario:
      typeof r.fechaInventario === 'string'
        ? r.fechaInventario.slice(0, 10)
        : r.fechaInventario.toISOString().slice(0, 10),
    responsableNombre: r.responsableNombre,
    sectorId: String(r.sector.id),
    sectorNombre: r.sector.nombre,
    subsectorId: String(r.subsector.id),
    subsectorNombre: r.subsector.nombre,
    lineasCount: r.lineas.length,
    productosCount: r.consolidado.length,
    totalPiezas,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : r.createdAt.toISOString(),
  }
}

function parseM3(mts3: unknown): number {
  return parseFloat(String(mts3).replace(',', '.')) || 0
}

type TomaDetalleRaw = {
  id: bigint | string
  fechaInventario: Date | string
  responsableNombre: string
  createdAt: Date | string
  sector: { id: bigint | string; nombre: string }
  subsector: { id: bigint | string; nombre: string }
  lineas: {
    id: bigint | string
    tipo: string
    cantidadPiezas: number
    codigoQr: string | null
    origenPaquete: string | null
    producto: { nombre: string; mts3: unknown; centroCosto?: { codigo: string } | null } | null
  }[]
  consolidado: {
    piezasTotales: number
    productoId: bigint | string
    producto: { id: bigint | string; nombre: string; mts3: unknown }
  }[]
}

export function mapInventarioTomaDetalle(r: TomaDetalleRaw): InventarioTomaDetalle {
  const consolidado: InventarioTomaConsolidadoRow[] = r.consolidado.map((c) => {
    const m3u = parseM3(c.producto.mts3)
    return {
      productoId: String(c.productoId),
      productoNombre: c.producto.nombre,
      piezasTotales: c.piezasTotales,
      mts3Unit: String(c.producto.mts3),
      mts3Total: c.piezasTotales * m3u,
    }
  })

  const lineas: InventarioTomaLineaRow[] = r.lineas.map((l) => {
    const m3u = l.producto ? parseM3(l.producto.mts3) : 0
    return {
      id: String(l.id),
      tipo: l.tipo === 'qr' ? 'qr' : 'manual',
      productoNombre: l.producto?.nombre ?? '—',
      cantidadPiezas: l.cantidadPiezas,
      codigoQr: l.codigoQr,
      origenPaquete: l.origenPaquete,
      mts3Linea: l.cantidadPiezas * m3u,
      centroCosto: l.producto?.centroCosto?.codigo?.trim() || null,
    }
  })

  const totalPiezas = consolidado.reduce((s, c) => s + c.piezasTotales, 0)
  const totalM3 = consolidado.reduce((s, c) => s + c.mts3Total, 0)

  return {
    id: String(r.id),
    fechaInventario:
      typeof r.fechaInventario === 'string'
        ? r.fechaInventario.slice(0, 10)
        : r.fechaInventario.toISOString().slice(0, 10),
    responsableNombre: r.responsableNombre,
    sectorId: String(r.sector.id),
    sectorNombre: r.sector.nombre,
    subsectorId: String(r.subsector.id),
    subsectorNombre: r.subsector.nombre,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : r.createdAt.toISOString(),
    lineasCount: lineas.length,
    totalPiezas,
    totalM3,
    consolidado,
    lineas,
  }
}
