import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import {
  getAserrioProduccionForReport,
  type AserrioProduccionReportRow,
} from '@/lib/server/aserrio-report-data'
import { mapRemanufacturaProduccionRows } from '@/lib/remanufactura-map-rows'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import { whereRemanufacturaProduccionSector } from '@/lib/server/remanufactura-queries'
import { labelTurnoAserraderoProduccion } from '@/lib/format'
import {
  MAQUINA_SECTORES,
  maquinaSectorForRemanufactura,
  type MaquinaSector,
} from '@/lib/maquina-sectores'

export type ProduccionSectorReportRow = {
  sector: MaquinaSector
  fecha: string
  turno: string | null
  maquina: string | null
  producto: string | null
  medida: string | null
  piezas: number
  mts3: number
  codigoQr: string | null
  etiqueta: string | null
  referencia: string | null
  estado: string | null
}

export { MAQUINA_SECTORES }
export type { MaquinaSector }

function normalizeFecha(date: string | Date): string {
  const s = typeof date === 'string' ? date : date.toISOString()
  return s.slice(0, 10)
}

function mapAserrioRows(rows: AserrioProduccionReportRow[]): ProduccionSectorReportRow[] {
  return rows.map((r) => ({
    sector: 'Aserradero' as MaquinaSector,
    fecha: normalizeFecha(r.fecha),
    turno: r.turno ? labelTurnoAserraderoProduccion(r.turno) : null,
    maquina: r.maquinaNombre,
    producto: r.productoNombre,
    medida: r.productoMedida,
    piezas: r.totalPiezas,
    mts3: r.mts3,
    codigoQr: r.codigoQr,
    etiqueta: r.etiqueta,
    referencia: null,
    estado: r.paqueteEstado,
  }))
}

function mapReaserrioRows(
  raw: {
    fecha: string | Date
    mts3: unknown
    maquina: { nombre: string } | null
    detalles: {
      cantidad: number
      mts3: unknown
      producto: { nombre: string; medida: string } | null
    }[]
    paquetes: { codigoQr: string; etiqueta: string; estado?: string | null }[]
  }[]
): ProduccionSectorReportRow[] {
  return raw.map((r) => {
    const det = r.detalles[0]
    const paq = r.paquetes[0]
    return {
      sector: 'Re-aserrío',
      fecha: normalizeFecha(r.fecha),
      turno: null,
      maquina: r.maquina?.nombre ?? null,
      producto: det?.producto?.nombre ?? null,
      medida: det?.producto?.medida ?? null,
      piezas: r.detalles.reduce((s, d) => s + d.cantidad, 0),
      mts3: parseFloat(String(r.mts3)) || 0,
      codigoQr: paq?.codigoQr ?? null,
      etiqueta: paq?.etiqueta ?? null,
      referencia: null,
      estado: paq?.estado ?? null,
    }
  })
}

function mapRemanufacturaRows(
  sector: 1 | 2,
  raw: Parameters<typeof mapRemanufacturaProduccionRows>[0]
): ProduccionSectorReportRow[] {
  const sectorLabel = maquinaSectorForRemanufactura(sector)
  return mapRemanufacturaProduccionRows(raw).map((r) => ({
    sector: sectorLabel,
    fecha: normalizeFecha(r.fecha),
    turno: r.turno ? labelTurnoAserraderoProduccion(r.turno) : null,
    maquina: r.maquina,
    producto: r.productoNombre,
    medida: null,
    piezas: r.totalPiezas,
    mts3: parseFloat(String(r.mts3)) || 0,
    codigoQr: r.paquete?.codigoQr ?? null,
    etiqueta: r.paquete?.etiqueta ?? null,
    referencia: r.correlativo,
    estado: null,
  }))
}

function mapCamaraRows(
  raw: {
    fechaIngreso: string | Date
    diasProgramados: number
    estado: string | null
    paquete: {
      codigoQr: string
      etiqueta: string
      cantidadPiezas: number
      aserrioDetalle?: { producto: { nombre: string; medida: string } | null } | null
    }
  }[]
): ProduccionSectorReportRow[] {
  return raw.map((r) => {
    const prod = r.paquete.aserrioDetalle?.producto
    const mts3 = m3DesdePaquete(
      r.paquete as unknown as Parameters<typeof m3DesdePaquete>[0]
    )
    return {
      sector: 'Cámara de secado',
      fecha: normalizeFecha(r.fechaIngreso),
      turno: null,
      maquina: null,
      producto: prod?.nombre ?? null,
      medida: prod?.medida ?? null,
      piezas: r.paquete.cantidadPiezas,
      mts3,
      codigoQr: r.paquete.codigoQr,
      etiqueta: r.paquete.etiqueta,
      referencia: `${r.diasProgramados} días prog.`,
      estado: r.estado,
    }
  })
}

/** Columnas que consume mapRemanufacturaProduccionRows (antes: include completo). */
const remanufacturaSectorSelect = {
  id: true,
  correlativo: true,
  fecha: true,
  turno: true,
  total: true,
  mts3: true,
  maquinaId: true,
  maquina: { select: { nombre: true } },
  detalles: {
    select: {
      id: true,
      cantidad: true,
      mts3: true,
      productoId: true,
      numeroPaquetes: true,
      producto: { select: { nombre: true, piezasPorPaquete: true } },
    },
  },
  paquetes: {
    select: {
      id: true,
      remanufacturaDetalleId: true,
      codigoQr: true,
      etiqueta: true,
      cantidadPiezas: true,
      fecha: true,
      hora: true,
    },
  },
} as const

export async function getProduccionSectorForReport(): Promise<ProduccionSectorReportRow[]> {
  const [aserrio, reaserrioRaw, camaraRaw, rem1Raw, rem2Raw] = await Promise.all([
    getAserrioProduccionForReport(),
    prisma.reaserrio.findMany({
      where: { detalles: { some: {} } },
      orderBy: { fecha: 'desc' },
      select: {
        fecha: true,
        mts3: true,
        maquina: { select: { nombre: true } },
        detalles: {
          select: {
            cantidad: true,
            mts3: true,
            producto: { select: { nombre: true, medida: true } },
          },
          orderBy: { id: 'asc' },
        },
        paquetes: { select: { codigoQr: true, etiqueta: true, estado: true }, orderBy: { id: 'asc' } },
      },
    }),
    prisma.camaraSecado.findMany({
      orderBy: { fechaIngreso: 'desc' },
      select: {
        fechaIngreso: true,
        diasProgramados: true,
        estado: true,
        paquete: {
          select: {
            codigoQr: true,
            etiqueta: true,
            cantidadPiezas: true,
            espesor: true,
            largo: true,
            ancho: true,
            aserrioDetalle: {
              select: { producto: { select: { nombre: true, medida: true, mts3: true } } },
            },
          },
        },
      },
    }),
    prisma.remanufactura.findMany({
      where: whereRemanufacturaProduccionSector(1),
      orderBy: { fecha: 'desc' },
      select: remanufacturaSectorSelect,
    }),
    prisma.remanufactura.findMany({
      where: whereRemanufacturaProduccionSector(2),
      orderBy: { fecha: 'desc' },
      select: remanufacturaSectorSelect,
    }),
  ])

  const reaserrio = toPlain(reaserrioRaw) as Parameters<typeof mapReaserrioRows>[0]
  const camara = toPlain(camaraRaw) as Parameters<typeof mapCamaraRows>[0]
  const rem1 = toPlain(rem1Raw) as Parameters<typeof mapRemanufacturaProduccionRows>[0]
  const rem2 = toPlain(rem2Raw) as Parameters<typeof mapRemanufacturaProduccionRows>[0]

  return [
    ...mapAserrioRows(aserrio),
    ...mapReaserrioRows(reaserrio),
    ...mapCamaraRows(camara),
    ...mapRemanufacturaRows(1, rem1),
    ...mapRemanufacturaRows(2, rem2),
  ]
}
