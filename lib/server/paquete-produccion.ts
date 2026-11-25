/**
 * Creación de paquetes (QR/etiqueta) de PRODUCCIÓN para aserradero, re-aserrío y remanufactura.
 *
 * Puntos de extensión previstos (no implementados aún):
 *  - `textoProducto(producto)`: hoy devuelve `producto.nombre` (futuro: nombre de subcategoría).
 *  - `cantidadPaquetes`: hoy solo 1 (futuro: N paquetes = N etiquetas con correlativos consecutivos;
 *    `siguienteCorrelativo` ya devuelve el primero libre y el lock se mantiene durante toda la tx).
 *  - regla "blank" sin piezasPorPaquete: se decide en la acción con `debeCrearPaquete(...)`.
 */
import { Prisma } from '@prisma/client'
import { horaChileActualComoTime } from '@/lib/date'
import { generatePackageCodeMaquinaCentroCosto } from '@/lib/qr-generator'
import { inactivarPaquetesActivosDelMismoRegistroProduccion } from '@/lib/server/inactivar-paquete-qr-anterior'

export type TipoPaqueteProduccion = 'aserrio' | 'reaserrio' | 'remanufactura'
export type Tx = Prisma.TransactionClient

/** Opciones recomendadas para `prisma.$transaction` interactivas de producción/consumo. */
export const TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 } as const

const LONGITUD_ETIQUETA = 100

interface AdaptadorTipo {
  /** Prefijo adicional del código QR (aserrío no lleva). */
  prefijoTipo: string
  /** Tabla (nombre fijo, nunca proviene de entrada de usuario). */
  tabla: 'aserrio_paquetes' | 'reaserrio_paquetes' | 'remanufactura_paquetes'
}

const ADAPTADORES: Record<TipoPaqueteProduccion, AdaptadorTipo> = {
  aserrio: { prefijoTipo: '', tabla: 'aserrio_paquetes' },
  reaserrio: { prefijoTipo: 'RE-', tabla: 'reaserrio_paquetes' },
  remanufactura: { prefijoTipo: 'RM-', tabla: 'remanufactura_paquetes' },
}

export interface ProductoParaPaquete {
  nombre: string
  centroCosto?: { codigo?: string | null; correlativoInicio?: number | null } | null
  categoria?: { nombre?: string | null } | null
}

/** Punto de extensión: texto que va tras `PROD` en la etiqueta. */
export function textoProducto(producto: Pick<ProductoParaPaquete, 'nombre'>): string {
  return producto.nombre
}

/** Prefijo completo del QR, p. ej. `RM-MD1-R2F-` (sin el correlativo de 5 dígitos). */
export function buildPrefijoQr(tipo: TipoPaqueteProduccion, codigoMaquina: string, codigoCC: string): string {
  const base = generatePackageCodeMaquinaCentroCosto(codigoMaquina, codigoCC, 0).slice(0, -5)
  return `${ADAPTADORES[tipo].prefijoTipo}${base}`
}

export function buildCodigoQr(prefijo: string, correlativo: number): string {
  // generatePackageCodeMaquinaCentroCosto aplica el padding de 5 dígitos; se reutiliza solo el sufijo.
  return `${prefijo}${String(Math.max(1, Math.floor(correlativo))).padStart(5, '0')}`
}

/** `COD ... | MQ ... | CC ... | CAT ... | PROD ...` truncada a 100 caracteres. */
export function buildEtiquetaTexto(args: {
  codigoQr: string
  nombreMaquina: string
  codigoCC: string
  nombreCategoria: string
  textoProducto: string
}): string {
  const partes: string[] = [`COD ${args.codigoQr}`]
  if (args.nombreMaquina) partes.push(`MQ ${args.nombreMaquina}`)
  if (args.codigoCC) partes.push(`CC ${args.codigoCC}`)
  if (args.nombreCategoria) partes.push(`CAT ${args.nombreCategoria}`)
  partes.push(`PROD ${args.textoProducto}`)
  return partes.join(' | ').slice(0, LONGITUD_ETIQUETA)
}

/** Regla actual: se crea paquete solo si hay piezasPorPaquete > 0 y 0 < cantidad <= piezasPorPaquete. */
export function debeCrearPaquete(piezasPorPaquete: number | null | undefined, cantidad: number): boolean {
  return piezasPorPaquete != null && piezasPorPaquete > 0 && cantidad > 0 && cantidad <= piezasPorPaquete
}

/** Lock transaccional por clave textual; se libera al terminar la transacción. */
export async function lockAdvisory(tx: Tx, clave: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${clave}))`
}

/**
 * Siguiente correlativo del QR para un prefijo. DEBE llamarse dentro de una transacción:
 * toma un advisory lock (hasta el commit) y luego consulta el máximo sufijo de 5 dígitos.
 * Mismo criterio que antes: ignora sufijos que no sean `-NNNNN`, y respeta `inicio`.
 */
export async function siguienteCorrelativo(
  tx: Tx,
  tipo: TipoPaqueteProduccion,
  prefijo: string,
  inicio: number
): Promise<number> {
  await lockAdvisory(tx, `paquete-qr:${ADAPTADORES[tipo].tabla}:${prefijo}`)
  // OJO: en plantillas etiquetadas la secuencia de escape para digitos se pierde; por eso se usa [0-9] en las regex SQL.
  const tabla = Prisma.raw(ADAPTADORES[tipo].tabla)
  const rows = await tx.$queryRaw<{ max: number | null }[]>`
    SELECT MAX((substring(codigo_qr from '-([0-9]{5})$'))::int)::int AS max
    FROM ${tabla}
    WHERE starts_with(codigo_qr, ${prefijo})
      AND codigo_qr ~ '-[0-9]{5}$'
      AND substring(codigo_qr from '-([0-9]{5})$')::int > 0`
  const max = rows[0]?.max ?? null
  const ini = inicio > 0 ? inicio : 1
  return max == null ? ini : Math.max(max + 1, ini)
}

export interface CrearPaqueteProduccionInput {
  tipo: TipoPaqueteProduccion
  /** Id de la cabecera (aserrio / reaserrio / remanufactura). */
  registroId: bigint
  detalleId: bigint
  maquinaId: bigint
  producto: ProductoParaPaquete
  tipoSalida: string
  cantidad: number
  /** `YYYY-MM-DD` */
  fecha: string
  /** Hoy solo 1; extensión futura (N etiquetas consecutivas). */
  cantidadPaquetes?: number
}

export interface PaqueteCreado {
  id: bigint
  codigoQr: string
  etiqueta: string
}

/**
 * Inactiva paquetes previos del registro y crea el paquete nuevo con correlativo atómico.
 * Debe ejecutarse dentro de `prisma.$transaction`; si algo falla, todo se revierte.
 */
export async function crearPaqueteProduccion(
  tx: Tx,
  input: CrearPaqueteProduccionInput
): Promise<PaqueteCreado[]> {
  const n = input.cantidadPaquetes ?? 1
  if (n !== 1) throw new Error('Creación de múltiples paquetes aún no soportada')

  const maquina = await tx.maquina.findUnique({ where: { id: input.maquinaId } })
  const codigoMaquina = maquina?.codigo?.trim() || '00'
  const nombreMaquina = maquina?.nombre || ''
  const cc = input.producto.centroCosto
  const codigoCC = cc?.codigo?.trim() || '01'
  const inicio = cc?.correlativoInicio && cc.correlativoInicio > 0 ? cc.correlativoInicio : 1
  const nombreCategoria = input.producto.categoria?.nombre || ''

  const prefijo = buildPrefijoQr(input.tipo, codigoMaquina, codigoCC)
  const primero = await siguienteCorrelativo(tx, input.tipo, prefijo, inicio)

  await inactivarPaquetesActivosDelMismoRegistroProduccion(input.tipo, input.registroId, tx)

  const creados: PaqueteCreado[] = []
  for (let i = 0; i < n; i++) {
    const codigoQr = buildCodigoQr(prefijo, primero + i)
    const etiqueta = buildEtiquetaTexto({
      codigoQr,
      nombreMaquina,
      codigoCC,
      nombreCategoria,
      textoProducto: textoProducto(input.producto),
    })
    const id = await insertarPaquete(tx, input, codigoQr, etiqueta)
    creados.push({ id, codigoQr, etiqueta })
  }
  return creados
}

async function insertarPaquete(
  tx: Tx,
  input: CrearPaqueteProduccionInput,
  codigoQr: string,
  etiqueta: string
): Promise<bigint> {
  const comunes = {
    tipoSalida: input.tipoSalida,
    cantidadPiezas: input.cantidad,
    etiqueta,
    codigoQr,
    fecha: new Date(input.fecha + 'T12:00:00'),
    hora: horaChileActualComoTime(),
  }
  if (input.tipo === 'aserrio') {
    const p = await tx.aserrioPaquete.create({
      data: { ...comunes, aserrioId: input.registroId, aserrioDetalleId: input.detalleId, estado: 'activo' },
      select: { id: true },
    })
    // El detalle de aserrío apunta a su paquete.
    await tx.aserrioDetalle.update({ where: { id: input.detalleId }, data: { paqueteId: p.id } })
    return p.id
  }
  if (input.tipo === 'reaserrio') {
    const p = await tx.reaserrioPaquete.create({
      data: { ...comunes, reaserrioId: input.registroId, reaserrioDetalleId: input.detalleId },
      select: { id: true },
    })
    return p.id
  }
  const p = await tx.remanufacturaPaquete.create({
    data: { ...comunes, remanufacturaId: input.registroId, remanufacturaDetalleId: input.detalleId },
    select: { id: true },
  })
  return p.id
}

/**
 * Correlativo de documento de remanufactura `RM-S{sector}-{año}-NNNNNN` (atómico: lock + máximo numérico).
 * Debe llamarse dentro de la transacción que crea la cabecera.
 */
export async function siguienteCorrelativoRemanufacturaDoc(tx: Tx, sector: number): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `RM-S${sector}-${year}-`
  await lockAdvisory(tx, `remanufactura-doc:${prefix}`)
  const rows = await tx.$queryRaw<{ max: bigint | null }[]>`
    SELECT MAX((substring(correlativo from '-([0-9]+)$'))::bigint) AS max
    FROM remanufactura
    WHERE starts_with(correlativo, ${prefix})
      AND correlativo ~ '-[0-9]+$'`
  const max = rows[0]?.max
  const n = max == null ? 1 : Number(max) + 1
  return `${prefix}${String(n).padStart(6, '0')}`
}
