import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import type { RecepcionRow } from '@/lib/recepcion-types'

function atNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

type RawRecepcion = {
  id: number
  numeroGuia: string
  fecha: string
  patente: string | null
  chofer: string | null
  tipoMadera: string | null
  observaciones: string | null
  proveedorId: string | number | bigint | null
  proveedor: { nombre: string; rut: string } | null
  predio: { nombre: string; rol?: string | null; certificacion?: string | null } | null
  predioRol?: string | null
  predioCertificacion?: string | null
  detalles: {
    cantidad: number
    cantidadRechazo: number
    mts3: string
    mts3Rechazo: string
    trozo: { medida: string; nombre: string } | null
  }[]
}

export function mapRecepcionesToRows(raw: RawRecepcion[]): RecepcionRow[] {
  return raw.map((r) => {
    let m3Jas = 0
    let m3Rechazo = 0
    const detalles = r.detalles.map((d) => {
      const ok = parseFloat(String(d.mts3))
      const rej = parseFloat(String(d.mts3Rechazo))
      m3Jas += ok
      m3Rechazo += rej
      return {
        nombre: d.trozo?.nombre ?? '—',
        medida: d.trozo?.medida ?? '—',
        cantidad: d.cantidad,
        cantidadRechazo: d.cantidadRechazo,
        mts3: String(d.mts3),
        mts3Rechazo: String(d.mts3Rechazo),
      }
    })
    return {
      id: r.id,
      numeroGuia: r.numeroGuia,
      fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
      m3Jas,
      m3Rechazo,
      proveedor: r.proveedor ? { nombre: r.proveedor.nombre, rut: r.proveedor.rut ?? null } : null,
      predio: r.predio ? { nombre: r.predio.nombre } : null,
      predioRol: r.predioRol ?? r.predio?.rol ?? null,
      predioCertificacion: r.predioCertificacion ?? r.predio?.certificacion ?? null,
      patente: r.patente,
      chofer: r.chofer,
      tipoMadera: r.tipoMadera,
      observaciones: r.observaciones,
      detalles,
    }
  })
}

export type RecepcionMensualSourceRow = RecepcionRow & {
  proveedorId: string | null
  proveedorRut: string | null
}

export function mapRecepcionesToMensualRows(raw: RawRecepcion[]): RecepcionMensualSourceRow[] {
  return raw.map((r) => {
    const base = mapRecepcionesToRows([r])[0]!
    return {
      ...base,
      proveedorId: r.proveedorId != null ? String(r.proveedorId) : null,
      proveedorRut: r.proveedor?.rut ?? null,
    }
  })
}

export type ProveedorReportOption = {
  id: string
  nombre: string
  rut: string
}

export async function getProveedoresForReport(): Promise<ProveedorReportOption[]> {
  const rows = await prisma.proveedor.findMany({
    orderBy: { nombre: 'asc' },
    select: { id: true, nombre: true, rut: true },
  })
  const plain = toPlain(rows) as { id: string; nombre: string; rut: string }[]
  return plain.map((p) => ({
    id: String(p.id),
    nombre: p.nombre,
    rut: p.rut,
  }))
}

export async function getRecepcionesForReport(options?: {
  fechaDesde?: string
  fechaHasta?: string
  take?: number
}) {
  const { fechaDesde, fechaHasta, take } = options ?? {}
  const where: { fecha?: { gte?: Date; lte?: Date } } = {}
  if (fechaDesde || fechaHasta) {
    where.fecha = {}
    if (fechaDesde) where.fecha.gte = atNoon(fechaDesde)
    if (fechaHasta) where.fecha.lte = atNoon(fechaHasta)
  }

  const rows = await prisma.recepcion.findMany({
    where: Object.keys(where).length > 0 ? where : undefined,
    orderBy: { fecha: 'desc' },
    take: take ?? undefined,
    // proveedor/trozo: solo columnas usadas. `predio` se mantiene completo para no alterar el payload devuelto.
    select: {
      id: true,
      numeroGuia: true,
      fecha: true,
      patente: true,
      chofer: true,
      tipoMadera: true,
      observaciones: true,
      proveedorId: true,
      proveedor: { select: { nombre: true, rut: true } },
      predio: true,
      predioRol: true,
      predioCertificacion: true,
      detalles: {
        select: {
          cantidad: true,
          cantidadRechazo: true,
          mts3: true,
          mts3Rechazo: true,
          trozo: { select: { medida: true, nombre: true } },
        },
      },
    },
  })

  const plain = toPlain(rows) as RawRecepcion[]
  return {
    rows: mapRecepcionesToRows(plain),
    mensualRows: mapRecepcionesToMensualRows(plain),
  }
}

export async function getLargoNominalRecepcion(): Promise<number> {
  const config = await prisma.procesoConfiguracion.findFirst({
    where: { proceso: { contains: 'recepcion', mode: 'insensitive' }, activo: true },
    select: { largoNominal: true },
  })
  if (config?.largoNominal != null) {
    return Number(config.largoNominal)
  }
  return 3.2
}
