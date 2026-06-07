import { prisma } from '@/lib/prisma'
import { formatEtiquetaProduccionTimestamp } from '@/lib/date'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import { buildQrChainForHit } from '@/lib/server/consulta-qr-chain'
import type {
  ConsultaQrMovimiento,
  ConsultaQrPaqueteResumen,
  ConsultaQrPaqueteVinculado,
  ConsultaQrResponse,
  ConsultaQrResult,
} from '@/lib/consulta-qr-types'

type PaqueteHit =
  | { origen: 'aserradero'; id: bigint }
  | { origen: 're_aserrío'; id: bigint }
  | { origen: 'remanufactura'; id: bigint }


function pushMovimiento(
  list: ConsultaQrMovimiento[],
  mov: Omit<ConsultaQrMovimiento, 'id'> & { id?: string }
) {
  list.push({
    id: mov.id ?? `${mov.tipo}-${mov.fecha}-${list.length}`,
    fecha: mov.fecha,
    tipo: mov.tipo,
    sector: mov.sector,
    detalle: mov.detalle,
    referencia: mov.referencia ?? null,
  })
}

function isoDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  if (typeof d === 'string') return d.includes('T') ? d : `${d}T12:00:00`
  return d.toISOString()
}

async function findPaqueteByCodigo(q: string): Promise<PaqueteHit | null> {
  const [mp, rp, ap] = await Promise.all([
    prisma.remanufacturaPaquete.findFirst({
      where: { codigoQr: q },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    }),
    prisma.reaserrioPaquete.findFirst({
      where: { codigoQr: q },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    }),
    prisma.aserrioPaquete.findFirst({
      where: { codigoQr: q },
      select: { id: true },
    }),
  ])
  if (mp) return { origen: 'remanufactura', id: mp.id }
  if (rp) return { origen: 're_aserrío', id: rp.id }
  if (ap) return { origen: 'aserradero', id: ap.id }
  return null
}

async function findPaqueteByEtiqueta(q: string): Promise<PaqueteHit | null> {
  const [mp, rp, ap] = await Promise.all([
    prisma.remanufacturaPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    }),
    prisma.reaserrioPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    }),
    prisma.aserrioPaquete.findFirst({
      where: { etiqueta: { equals: q, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    }),
  ])
  if (mp) return { origen: 'remanufactura', id: mp.id }
  if (rp) return { origen: 're_aserrío', id: rp.id }
  if (ap) return { origen: 'aserradero', id: ap.id }
  return null
}

function productoMeta(prod: {
  nombre: string
  mts3: unknown
  subcategoria: { nombre: string; categoria: { nombre: string } | null } | null
  centroCosto: { nombre: string } | null
} | null | undefined) {
  if (!prod) {
    return {
      productoNombre: null as string | null,
      categoriaNombre: null as string | null,
      centroCostoNombre: null as string | null,
      mts3: 0,
    }
  }
  return {
    productoNombre: prod.nombre,
    categoriaNombre: prod.subcategoria?.categoria?.nombre ?? prod.subcategoria?.nombre ?? null,
    centroCostoNombre: prod.centroCosto?.nombre ?? null,
    mts3: parseFloat(String(prod.mts3)) || 0,
  }
}

async function buildFromAserrio(id: bigint): Promise<ConsultaQrResult> {
  const pak = await prisma.aserrioPaquete.findUnique({
    where: { id },
    include: {
      aserrio: { include: { maquina: true } },
      aserrioDetalle: { include: { producto: { include: { subcategoria: { include: { categoria: true } }, centroCosto: true } } } },
      camaraSecados: true,
      cepillados: true,
      impregnados: true,
      inventarios: true,
      reaserrioEntradas: { include: { reaserrio: { include: { maquina: true, paquetes: true } } } },
      remanufacturaEntradas: { include: { remanufactura: { include: { maquina: true, paquetes: true } } } },
      inventarioTomaLineas: { include: { toma: { include: { sector: true, subsector: true } } } },
      salidaLineas: { include: { documento: true } },
    },
  })
  if (!pak) throw new Error('Paquete no encontrado')

  const meta = productoMeta(pak.aserrioDetalle?.producto)
  const m3 = m3DesdePaquete(pak)
  const fechaProd = formatEtiquetaProduccionTimestamp(pak.fecha, pak.hora)

  const paquete: ConsultaQrPaqueteResumen = {
    origen: 'aserradero',
    id: String(pak.id),
    codigoQr: pak.codigoQr,
    etiqueta: pak.etiqueta,
    estado: pak.estado,
    sectorOrigen: 'Aserradero',
    sectorActual: 'Aserradero',
    sectorActualDetalle: null,
    qrConsultadoEsVigente: true,
    codigoQrVigente: pak.codigoQr,
    cantidadPiezas: pak.cantidadPiezas,
    m3,
    productoNombre: meta.productoNombre,
    categoriaNombre: meta.categoriaNombre,
    centroCostoNombre: meta.centroCostoNombre,
    maquinaNombre: pak.aserrio?.maquina?.nombre ?? null,
    fechaProduccion: fechaProd,
    tipoSalida: pak.tipoSalida,
    espesor: pak.espesor != null ? Number(pak.espesor) : null,
    largo: pak.largo != null ? Number(pak.largo) : null,
    ancho: pak.ancho != null ? Number(pak.ancho) : null,
  }

  const vinculados: ConsultaQrPaqueteVinculado[] = [
    {
      origen: 'aserradero',
      codigoQr: pak.codigoQr,
      etiqueta: pak.etiqueta,
      estado: pak.estado,
      rol: 'actual',
    },
  ]

  const movimientos: ConsultaQrMovimiento[] = []

  pushMovimiento(movimientos, {
    fecha: isoDate(pak.aserrio?.fecha ?? pak.fecha),
    tipo: 'Producción',
    sector: 'Aserradero',
    detalle: `Paquete generado — ${pak.cantidadPiezas} piezas, ${m3.toFixed(3)} m³ JAS`,
    referencia: pak.aserrio?.maquina?.nombre ?? null,
  })

  for (const c of pak.camaraSecados) {
    pushMovimiento(movimientos, {
      fecha: isoDate(c.fechaIngreso),
      tipo: 'Ingreso cámara de secado',
      sector: 'Cámara de secado',
      detalle: `Estado: ${c.estado ?? '—'} · ${c.diasProgramados} días programados`,
      referencia: c.fechaSalidaEstimada ? `Salida est.: ${isoDate(c.fechaSalidaEstimada).slice(0, 10)}` : null,
    })
  }

  for (const e of pak.reaserrioEntradas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(e.reaserrio.fecha),
      tipo: 'Consumo re-aserrío',
      sector: 'Re-aserrío',
      detalle: `${e.cantidad} piezas consumidas (${parseFloat(String(e.mts3)).toFixed(3)} m³ JAS)`,
      referencia: e.reaserrio.maquina?.nombre ?? null,
    })
    for (const child of e.reaserrio.paquetes) {
      if (child.codigoQr === pak.codigoQr) continue
      vinculados.push({
        origen: 're_aserrío',
        codigoQr: child.codigoQr,
        etiqueta: child.etiqueta,
        estado: child.estado,
        rol: 'derivado',
      })
    }
  }

  for (const e of pak.remanufacturaEntradas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(e.remanufactura.fecha),
      tipo: 'Consumo remanufactura',
      sector: `Remanufactura S${e.remanufactura.sector}`,
      detalle: `${e.cantidad} piezas consumidas (${parseFloat(String(e.mts3)).toFixed(3)} m³ JAS)`,
      referencia: e.remanufactura.maquina?.nombre ?? null,
    })
    for (const child of e.remanufactura.paquetes) {
      vinculados.push({
        origen: 'remanufactura',
        codigoQr: child.codigoQr,
        etiqueta: child.etiqueta,
        estado: child.estado,
        rol: 'derivado',
      })
    }
  }

  for (const l of pak.inventarioTomaLineas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(l.toma.fechaInventario),
      tipo: 'Inventario (toma)',
      sector: 'Inventario',
      detalle: `${l.cantidadPiezas ?? pak.cantidadPiezas} piezas — ${l.toma.sector?.nombre ?? 'Sector'} / ${l.toma.subsector?.nombre ?? 'Subsector'}`,
      referencia: l.toma.responsableNombre ?? null,
    })
  }

  for (const l of pak.salidaLineas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(l.documento.fechaHora),
      tipo: 'Salida / venta',
      sector: 'Salida',
      detalle: `Documento ${l.documento.numeroDocumento} — paquete vendido / despachado`,
      referencia: l.documento.cliente ?? null,
    })
  }

  movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha))

  return {
    paquete,
    historialQr: [],
    vinculados,
    movimientos,
    impresion: {
      codigoQr: pak.codigoQr,
      etiqueta: pak.etiqueta,
      cantidadPiezas: pak.cantidadPiezas,
      fechaProduccion: fechaProd,
      maquinaNombre: pak.aserrio?.maquina?.nombre ?? null,
      productoNombre: meta.productoNombre,
      m3,
    },
  }
}

async function buildFromReaserrio(id: bigint): Promise<ConsultaQrResult> {
  const pak = await prisma.reaserrioPaquete.findUnique({
    where: { id },
    include: {
      reaserrio: { include: { maquina: true, entradas: { include: { aserrioPaquete: true } } } },
      reaserrioDetalle: { include: { producto: { include: { subcategoria: { include: { categoria: true } }, centroCosto: true } } } },
      inventarioTomaLineas: { include: { toma: { include: { sector: true, subsector: true } } } },
      salidaLineas: { include: { documento: true } },
    },
  })
  if (!pak) throw new Error('Paquete no encontrado')

  const meta = productoMeta(pak.reaserrioDetalle?.producto)
  const m3 = meta.mts3 * pak.cantidadPiezas
  const fechaProd = formatEtiquetaProduccionTimestamp(pak.fecha, pak.hora)

  const paquete: ConsultaQrPaqueteResumen = {
    origen: 're_aserrío',
    id: String(pak.id),
    codigoQr: pak.codigoQr,
    etiqueta: pak.etiqueta,
    estado: pak.estado,
    sectorOrigen: 'Aserradero',
    sectorActual: 'Re-aserrío',
    sectorActualDetalle: null,
    qrConsultadoEsVigente: true,
    codigoQrVigente: pak.codigoQr,
    cantidadPiezas: pak.cantidadPiezas,
    m3,
    productoNombre: meta.productoNombre,
    categoriaNombre: meta.categoriaNombre,
    centroCostoNombre: meta.centroCostoNombre,
    maquinaNombre: pak.reaserrio?.maquina?.nombre ?? null,
    fechaProduccion: fechaProd,
    tipoSalida: pak.tipoSalida,
    espesor: null,
    largo: null,
    ancho: null,
  }

  const vinculados: ConsultaQrPaqueteVinculado[] = [
    {
      origen: 're_aserrío',
      codigoQr: pak.codigoQr,
      etiqueta: pak.etiqueta,
      estado: pak.estado,
      rol: 'actual',
    },
  ]

  const movimientos: ConsultaQrMovimiento[] = []

  for (const ent of pak.reaserrio.entradas) {
    const ap = ent.aserrioPaquete
    vinculados.push({
      origen: 'aserradero',
      codigoQr: ap.codigoQr,
      etiqueta: ap.etiqueta,
      estado: ap.estado,
      rol: 'origen',
    })
    pushMovimiento(movimientos, {
      fecha: isoDate(pak.reaserrio.fecha),
      tipo: 'Consumo re-aserrío (origen)',
      sector: 'Re-aserrío',
      detalle: `Ingresó paquete ${ap.codigoQr} — ${ent.cantidad} piezas`,
      referencia: pak.reaserrio.maquina?.nombre ?? null,
    })
  }

  pushMovimiento(movimientos, {
    fecha: isoDate(pak.reaserrio.fecha),
    tipo: 'Producción',
    sector: 'Re-aserrío',
    detalle: `Paquete generado — ${pak.cantidadPiezas} piezas, ${m3.toFixed(3)} m³ JAS`,
    referencia: pak.reaserrio.maquina?.nombre ?? null,
  })

  for (const l of pak.inventarioTomaLineas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(l.toma.fechaInventario),
      tipo: 'Inventario (toma)',
      sector: 'Inventario',
      detalle: `${l.cantidadPiezas ?? pak.cantidadPiezas} piezas — ${l.toma.sector?.nombre ?? 'Sector'} / ${l.toma.subsector?.nombre ?? 'Subsector'}`,
      referencia: l.toma.responsableNombre ?? null,
    })
  }

  for (const l of pak.salidaLineas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(l.documento.fechaHora),
      tipo: 'Salida / venta',
      sector: 'Salida',
      detalle: `Documento ${l.documento.numeroDocumento} — paquete vendido / despachado`,
      referencia: l.documento.cliente ?? null,
    })
  }

  movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha))

  return {
    paquete,
    historialQr: [],
    vinculados,
    movimientos,
    impresion: {
      codigoQr: pak.codigoQr,
      etiqueta: pak.etiqueta,
      cantidadPiezas: pak.cantidadPiezas,
      fechaProduccion: fechaProd,
      maquinaNombre: pak.reaserrio?.maquina?.nombre ?? null,
      productoNombre: meta.productoNombre,
      m3,
    },
  }
}

async function buildFromRemanufactura(id: bigint): Promise<ConsultaQrResult> {
  const pak = await prisma.remanufacturaPaquete.findUnique({
    where: { id },
    include: {
      remanufactura: { include: { maquina: true, entradas: { include: { aserrioPaquete: true } } } },
      remanufacturaDetalle: { include: { producto: { include: { subcategoria: { include: { categoria: true } }, centroCosto: true } } } },
      inventarioTomaLineas: { include: { toma: { include: { sector: true, subsector: true } } } },
      salidaLineas: { include: { documento: true } },
    },
  })
  if (!pak) throw new Error('Paquete no encontrado')

  const meta = productoMeta(pak.remanufacturaDetalle?.producto)
  const m3 = meta.mts3 * pak.cantidadPiezas
  const fechaProd = formatEtiquetaProduccionTimestamp(pak.fecha, pak.hora)
  const sectorRm = `Remanufactura S${pak.remanufactura.sector}`

  const paquete: ConsultaQrPaqueteResumen = {
    origen: 'remanufactura',
    id: String(pak.id),
    codigoQr: pak.codigoQr,
    etiqueta: pak.etiqueta,
    estado: pak.estado,
    sectorOrigen: 'Aserradero',
    sectorActual: sectorRm,
    sectorActualDetalle: null,
    qrConsultadoEsVigente: true,
    codigoQrVigente: pak.codigoQr,
    cantidadPiezas: pak.cantidadPiezas,
    m3,
    productoNombre: meta.productoNombre,
    categoriaNombre: meta.categoriaNombre,
    centroCostoNombre: meta.centroCostoNombre,
    maquinaNombre: pak.remanufactura?.maquina?.nombre ?? null,
    fechaProduccion: fechaProd,
    tipoSalida: pak.tipoSalida,
    espesor: null,
    largo: null,
    ancho: null,
  }

  const vinculados: ConsultaQrPaqueteVinculado[] = [
    {
      origen: 'remanufactura',
      codigoQr: pak.codigoQr,
      etiqueta: pak.etiqueta,
      estado: pak.estado,
      rol: 'actual',
    },
  ]

  const movimientos: ConsultaQrMovimiento[] = []

  for (const ent of pak.remanufactura.entradas) {
    const ap = ent.aserrioPaquete
    vinculados.push({
      origen: 'aserradero',
      codigoQr: ap.codigoQr,
      etiqueta: ap.etiqueta,
      estado: ap.estado,
      rol: 'origen',
    })
    pushMovimiento(movimientos, {
      fecha: isoDate(pak.remanufactura.fecha),
      tipo: 'Consumo remanufactura (origen)',
      sector: sectorRm,
      detalle: `Ingresó paquete ${ap.codigoQr} — ${ent.cantidad} piezas`,
      referencia: pak.remanufactura.maquina?.nombre ?? null,
    })
  }

  pushMovimiento(movimientos, {
    fecha: isoDate(pak.remanufactura.fecha),
    tipo: 'Producción',
    sector: sectorRm,
    detalle: `Paquete generado — ${pak.cantidadPiezas} piezas, ${m3.toFixed(3)} m³ JAS`,
    referencia: pak.remanufactura.maquina?.nombre ?? null,
  })

  for (const l of pak.inventarioTomaLineas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(l.toma.fechaInventario),
      tipo: 'Inventario (toma)',
      sector: 'Inventario',
      detalle: `${l.cantidadPiezas ?? pak.cantidadPiezas} piezas — ${l.toma.sector?.nombre ?? 'Sector'} / ${l.toma.subsector?.nombre ?? 'Subsector'}`,
      referencia: l.toma.responsableNombre ?? null,
    })
  }

  for (const l of pak.salidaLineas) {
    pushMovimiento(movimientos, {
      fecha: isoDate(l.documento.fechaHora),
      tipo: 'Salida / venta',
      sector: 'Salida',
      detalle: `Documento ${l.documento.numeroDocumento} — paquete vendido / despachado`,
      referencia: l.documento.cliente ?? null,
    })
  }

  movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha))

  return {
    paquete,
    historialQr: [],
    vinculados,
    movimientos,
    impresion: {
      codigoQr: pak.codigoQr,
      etiqueta: pak.etiqueta,
      cantidadPiezas: pak.cantidadPiezas,
      fechaProduccion: fechaProd,
      maquinaNombre: pak.remanufactura?.maquina?.nombre ?? null,
      productoNombre: meta.productoNombre,
      m3,
    },
  }
}

/** Consulta trazabilidad completa de un paquete por código QR o texto de etiqueta. */
export async function consultarPaquetePorCodigo(raw: string): Promise<ConsultaQrResponse> {
  const q = raw.trim()
  if (!q) return { ok: false, error: 'Ingrese un código o escanee el QR' }

  let hit = await findPaqueteByCodigo(q)
  if (!hit) hit = await findPaqueteByEtiqueta(q)
  if (!hit) return { ok: false, error: 'Paquete no encontrado. Verifique el código o la etiqueta.' }

  try {
    let data: ConsultaQrResult
    if (hit.origen === 'aserradero') data = await buildFromAserrio(hit.id)
    else if (hit.origen === 're_aserrío') data = await buildFromReaserrio(hit.id)
    else data = await buildFromRemanufactura(hit.id)

    // Deduplicar vinculados por codigoQr
    const seen = new Set<string>()
    data.vinculados = data.vinculados.filter((v) => {
      if (seen.has(v.codigoQr)) return false
      seen.add(v.codigoQr)
      return true
    })

    const chain = await buildQrChainForHit(hit, data.paquete.codigoQr)
    data.historialQr = chain.historialQr
    data.paquete.sectorOrigen = chain.ubicacion.sectorOrigen
    data.paquete.sectorActual = chain.ubicacion.sectorActual
    data.paquete.sectorActualDetalle = chain.ubicacion.sectorActualDetalle
    data.paquete.qrConsultadoEsVigente = chain.ubicacion.qrConsultadoEsVigente
    data.paquete.codigoQrVigente = chain.ubicacion.codigoQrVigente

    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Error al consultar paquete' }
  }
}
