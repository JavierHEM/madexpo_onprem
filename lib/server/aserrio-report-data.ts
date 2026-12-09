import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { maquinaSectorMatches, normalizeMaquinaSector } from '@/lib/maquina-sectores'

export type MaquinaReportOption = {
  id: string
  nombre: string
  codigo: string | null
}

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

export type AserrioProduccionReportRow = {
  id: string
  fecha: string
  turno: string | null
  maquinaId: string | null
  maquinaNombre: string | null
  maquinaCodigo: string | null
  totalPiezas: number
  mts3: number
  productoNombre: string | null
  productoMedida: string | null
  tipoSalida: string | null
  piezasPorPaquete: number | null
  diferencia: number | null
  motivoProduccion: string | null
  codigoQr: string | null
  etiqueta: string | null
  paqueteEstado: string | null
  tienePaquete: boolean
}

export type TiempoMuertoReportRow = {
  id: string
  maquinaId: string | null
  maquinaNombre: string | null
  /** Sector de la máquina según maestros (normalizado); SIN_SECTOR si no tiene. */
  sector: string
  fechaInicio: string
  fechaFin: string | null
  produccionM2PorHora: number
  m3Perdidos: number
  motivo: string | null
  observaciones: string | null
}

function mapProduccionRow(r: {
  id: unknown
  fecha: string | Date
  total: number
  mts3: unknown
  turno: string | null
  maquinaId: unknown
  maquina: { nombre: string; codigo?: string | null } | null
  detalles: Array<{
    tipoSalida: string
    cantidad: number
    mts3: unknown
    motivoProduccion: string | null
    producto: { nombre: string; medida: string; piezasPorPaquete: number | null } | null
    paqueteId: unknown
    paquete: { codigoQr: string; etiqueta: string; estado: string | null } | null
  }>
}): AserrioProduccionReportRow {
  const detalles = r.detalles || []
  const primerDetalle = detalles[0]
  const totalPiezas = detalles.reduce((sum, d) => sum + (d.cantidad || 0), 0) || r.total || 0
  const piezasPorPaquete = primerDetalle?.producto?.piezasPorPaquete ?? null
  const diferencia = piezasPorPaquete != null ? piezasPorPaquete - totalPiezas : null
  const detalleConPaquete = detalles.find((d) => d.paqueteId)
  const paquete = detalleConPaquete?.paquete ?? null

  return {
    id: String(r.id),
    fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
    turno: r.turno,
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    maquinaNombre: r.maquina?.nombre ?? null,
    maquinaCodigo: r.maquina?.codigo ?? null,
    totalPiezas,
    mts3: parseFloat(String(r.mts3)) || 0,
    productoNombre: primerDetalle?.producto?.nombre ?? primerDetalle?.tipoSalida ?? null,
    productoMedida: primerDetalle?.producto?.medida ?? null,
    tipoSalida: primerDetalle?.tipoSalida ?? null,
    piezasPorPaquete,
    diferencia,
    motivoProduccion: primerDetalle?.motivoProduccion ?? null,
    codigoQr: paquete?.codigoQr ?? null,
    etiqueta: paquete?.etiqueta ?? null,
    paqueteEstado: paquete?.estado ?? null,
    tienePaquete: paquete != null,
  }
}

export async function getAserrioProduccionForReport(options?: {
  fechaDesde?: string
  fechaHasta?: string
}) {
  const { fechaDesde, fechaHasta } = options ?? {}
  const where: {
    OR: ({ tipoRegistro: string } | { tipoRegistro: null })[]
    fecha?: { gte?: Date; lte?: Date }
  } = {
    OR: [{ tipoRegistro: 'produccion' }, { tipoRegistro: null }],
  }
  if (fechaDesde || fechaHasta) {
    where.fecha = {}
    if (fechaDesde) where.fecha.gte = atNoon(fechaDesde)
    if (fechaHasta) where.fecha.lte = atNoon(fechaHasta)
  }

  const rows = await prisma.aserrio.findMany({
    where,
    orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
    // Solo las columnas que consume mapProduccionRow (antes: include completo de maquina/producto/paquete).
    select: {
      id: true,
      fecha: true,
      total: true,
      mts3: true,
      turno: true,
      maquinaId: true,
      maquina: { select: { nombre: true, codigo: true } },
      detalles: {
        select: {
          tipoSalida: true,
          cantidad: true,
          mts3: true,
          motivoProduccion: true,
          paqueteId: true,
          producto: { select: { nombre: true, medida: true, piezasPorPaquete: true } },
          paquete: { select: { codigoQr: true, etiqueta: true, estado: true } },
        },
        orderBy: { id: 'asc' },
      },
    },
  })

  const plain = toPlain(rows) as Array<{
    id: unknown
    fecha: string | Date
    total: number
    mts3: unknown
    turno: string | null
    maquinaId: unknown
    maquina: { nombre: string; codigo?: string | null } | null
    detalles: Array<{
      tipoSalida: string
      cantidad: number
      mts3: unknown
      motivoProduccion: string | null
      producto: { nombre: string; medida: string; piezasPorPaquete: number | null } | null
      paqueteId: unknown
      paquete: { codigoQr: string; etiqueta: string; estado: string | null } | null
    }>
  }>
  return plain.map(mapProduccionRow)
}

export async function getMaquinasAserraderoForReport(): Promise<MaquinaReportOption[]> {
  const rows = await prisma.maquina.findMany({
    orderBy: { nombre: 'asc' },
    select: { id: true, nombre: true, codigo: true, sector: true },
  })
  const plain = toPlain(rows) as Array<{
    id: string
    nombre: string
    codigo: string | null
    sector: string | null
  }>
  return plain
    .filter((m) => maquinaSectorMatches(m.sector, 'Aserradero'))
    .map((m) => ({
      id: String(m.id),
      nombre: m.nombre,
      codigo: m.codigo ?? null,
    }))
}

export const SIN_SECTOR = 'Sin sector'

/** Paradas de todas las máquinas (cualquier sector); el filtro por sector y máquina se hace en el cliente. */
export async function getTiemposMuertosForReport(): Promise<TiempoMuertoReportRow[]> {
  const rows = await prisma.tiempoMuerto.findMany({
    // Las paradas sin máquina no se pueden atribuir a un equipo: no se informan.
    where: { maquina: { isNot: null } },
    orderBy: { fechaInicio: 'desc' },
    select: {
      id: true,
      maquinaId: true,
      fechaInicio: true,
      fechaFin: true,
      produccionM2PorHora: true,
      m3Perdidos: true,
      motivo: true,
      observaciones: true,
      maquina: { select: { nombre: true, sector: true } },
    },
  })

  const plain = toPlain(rows) as Array<{
    id: string
    maquinaId: string | null
    maquina: { nombre: string; sector: string | null } | null
    fechaInicio: string
    fechaFin: string | null
    produccionM2PorHora: string
    m3Perdidos: string
    motivo: string | null
    observaciones: string | null
  }>

  return plain
    .map((r) => ({
      id: String(r.id),
      maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
      maquinaNombre: r.maquina?.nombre ?? null,
      // Sectores fuera del catálogo (p. ej. «Descortezado») se muestran tal cual están en maestros.
      sector: normalizeMaquinaSector(r.maquina?.sector) ?? (r.maquina?.sector?.trim() || SIN_SECTOR),
      fechaInicio: r.fechaInicio,
      fechaFin: r.fechaFin,
      produccionM2PorHora: parseFloat(String(r.produccionM2PorHora)) || 0,
      m3Perdidos: parseFloat(String(r.m3Perdidos)) || 0,
      motivo: r.motivo ?? null,
      observaciones: r.observaciones ?? null,
    }))
}

export type MaquinaConSectorReport = { id: string; nombre: string; sector: string }

/**
 * Todas las máquinas de maestros con su sector (normalizado al catálogo; si no calza, tal cual está escrito),
 * para que los filtros de reportes muestren cada equipo aunque no tenga movimientos en el período.
 */
export async function getMaquinasParaReportes(): Promise<MaquinaConSectorReport[]> {
  const rows = await prisma.maquina.findMany({
    orderBy: { nombre: 'asc' },
    select: { id: true, nombre: true, sector: true },
  })
  return rows.map((m) => ({
    id: String(m.id),
    nombre: m.nombre,
    sector: normalizeMaquinaSector(m.sector) ?? (m.sector?.trim() || SIN_SECTOR),
  }))
}
