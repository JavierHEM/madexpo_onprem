import { prisma } from '@/lib/prisma'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import {
  SIN_ASIGNAR,
  STOCK_UBICACION_CAMARA,
  STOCK_UBICACION_PLANTA,
  type StockOrigen,
  type StockPlantaRow,
} from '@/lib/stock-planta-report'

/** Paquete vigente: sin estado o `activo` (los consumidos quedan `inactivo`; los despachados `salida`). */
const ESTADO_VIGENTE = {
  OR: [{ estado: null }, { estado: { equals: 'activo', mode: 'insensitive' as const } }],
}

const productoSelect = {
  nombre: true,
  medida: true,
  mts3: true,
  espesor: true,
  largo: true,
  ancho: true,
  subcategoria: { select: { nombre: true } },
  centroCosto: { select: { codigo: true, nombre: true } },
} as const

type ProductoSel = {
  nombre: string
  medida: string
  mts3: unknown
  espesor: unknown
  largo: unknown
  ancho: unknown
  subcategoria: { nombre: string } | null
  centroCosto: { codigo: string; nombre: string } | null
} | null

function isoFecha(fecha: Date | null, respaldo: Date): string {
  return (fecha ?? respaldo).toISOString().slice(0, 10)
}

function num(v: unknown): number | null {
  if (v == null) return null
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

function dimensiones(e: unknown, a: unknown, l: unknown): string | null {
  const ne = num(e)
  const na = num(a)
  const nl = num(l)
  if (ne == null && na == null && nl == null) return null
  const f = (n: number | null) => (n == null ? '—' : String(Number(n.toFixed(2))))
  return `${f(ne)} x ${f(na)} x ${f(nl)}`
}

function ccLabel(p: ProductoSel): string {
  const cc = p?.centroCosto
  return cc ? `${cc.codigo} - ${cc.nombre}` : SIN_ASIGNAR
}

/**
 * Stock en planta: todos los paquetes producidos aún activos.
 * Tres consultas con joins (una por tipo de paquete); sin N+1.
 * Un paquete de aserradero en cámara de secado en proceso se marca «En cámara».
 */
export async function getStockPlantaForReport(): Promise<StockPlantaRow[]> {
  const [aserrio, reaserrio, reman] = await Promise.all([
    prisma.aserrioPaquete.findMany({
      where: ESTADO_VIGENTE,
      select: {
        codigoQr: true,
        fecha: true,
        createdAt: true,
        cantidadPiezas: true,
        espesor: true,
        largo: true,
        ancho: true,
        tipoSalida: true,
        aserrio: { select: { maquina: { select: { nombre: true } } } },
        aserrioDetalle: { select: { producto: { select: productoSelect } } },
        camaraSecados: { where: { estado: 'en_proceso' }, select: { id: true }, take: 1 },
      },
    }),
    prisma.reaserrioPaquete.findMany({
      where: ESTADO_VIGENTE,
      select: {
        codigoQr: true,
        fecha: true,
        createdAt: true,
        cantidadPiezas: true,
        tipoSalida: true,
        reaserrio: { select: { maquina: { select: { nombre: true } } } },
        reaserrioDetalle: { select: { producto: { select: productoSelect } } },
      },
    }),
    prisma.remanufacturaPaquete.findMany({
      where: ESTADO_VIGENTE,
      select: {
        codigoQr: true,
        fecha: true,
        createdAt: true,
        cantidadPiezas: true,
        tipoSalida: true,
        remanufactura: { select: { sector: true, maquina: { select: { nombre: true } } } },
        remanufacturaDetalle: { select: { producto: { select: productoSelect } } },
      },
    }),
  ])

  const rows: StockPlantaRow[] = []

  for (const p of aserrio) {
    const prod = (p.aserrioDetalle?.producto ?? null) as ProductoSel
    rows.push({
      origen: 'Aserradero',
      codigoQr: p.codigoQr,
      fecha: isoFecha(p.fecha, p.createdAt),
      producto: prod?.nombre ?? p.tipoSalida ?? SIN_ASIGNAR,
      subcategoria: prod?.subcategoria?.nombre ?? SIN_ASIGNAR,
      centroCosto: ccLabel(prod),
      centroCostoCodigo: prod?.centroCosto?.codigo?.trim() || null,
      maquina: p.aserrio?.maquina?.nombre ?? null,
      dimensiones:
        dimensiones(p.espesor, p.ancho, p.largo) ?? dimensiones(prod?.espesor, prod?.ancho, prod?.largo),
      piezas: p.cantidadPiezas,
      m3: m3DesdePaquete(p),
      ubicacion: p.camaraSecados.length > 0 ? STOCK_UBICACION_CAMARA : STOCK_UBICACION_PLANTA,
    })
  }

  for (const p of reaserrio) {
    const prod = (p.reaserrioDetalle?.producto ?? null) as ProductoSel
    rows.push({
      origen: 'Re-aserrío',
      codigoQr: p.codigoQr,
      fecha: isoFecha(p.fecha, p.createdAt),
      producto: prod?.nombre ?? p.tipoSalida ?? SIN_ASIGNAR,
      subcategoria: prod?.subcategoria?.nombre ?? SIN_ASIGNAR,
      centroCosto: ccLabel(prod),
      centroCostoCodigo: prod?.centroCosto?.codigo?.trim() || null,
      maquina: p.reaserrio?.maquina?.nombre ?? null,
      dimensiones: dimensiones(prod?.espesor, prod?.ancho, prod?.largo),
      piezas: p.cantidadPiezas,
      m3: (Number(prod?.mts3) || 0) * p.cantidadPiezas,
      ubicacion: STOCK_UBICACION_PLANTA,
    })
  }

  for (const p of reman) {
    const prod = (p.remanufacturaDetalle?.producto ?? null) as ProductoSel
    const origen: StockOrigen = p.remanufactura?.sector === 2 ? 'Remanufactura S2' : 'Remanufactura S1'
    rows.push({
      origen,
      codigoQr: p.codigoQr,
      fecha: isoFecha(p.fecha, p.createdAt),
      producto: prod?.nombre ?? p.tipoSalida ?? SIN_ASIGNAR,
      subcategoria: prod?.subcategoria?.nombre ?? SIN_ASIGNAR,
      centroCosto: ccLabel(prod),
      centroCostoCodigo: prod?.centroCosto?.codigo?.trim() || null,
      maquina: p.remanufactura?.maquina?.nombre ?? null,
      dimensiones: dimensiones(prod?.espesor, prod?.ancho, prod?.largo),
      piezas: p.cantidadPiezas,
      m3: (Number(prod?.mts3) || 0) * p.cantidadPiezas,
      ubicacion: STOCK_UBICACION_PLANTA,
    })
  }

  return rows.sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.codigoQr.localeCompare(b.codigoQr))
}
