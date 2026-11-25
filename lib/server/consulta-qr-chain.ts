import { prisma } from '@/lib/prisma'
import { formatEtiquetaProduccionTimestamp } from '@/lib/date'
import { PAQUETE_ESTADO_SALIDA } from '@/lib/salida-constants'
import type { ConsultaQrOrigen } from '@/lib/consulta-qr-types'

export type QrChainNode = {
  origen: ConsultaQrOrigen
  id: bigint
  codigoQr: string
  etiqueta: string
  estado: string | null
  sectorCreacion: string
  fechaCreacion: string | null
  /** Hijos generados al consumir este paquete en otro sector. */
  children: QrChainNode[]
  enCamaraSecado: boolean
  enSalida: boolean
  salidaDetalle: string | null
}

export type QrHistorialItem = {
  orden: number
  origen: ConsultaQrOrigen
  codigoQr: string
  etiqueta: string
  estado: string | null
  sectorCreacion: string
  fechaCreacion: string | null
  esConsultado: boolean
  qrHabilitado: boolean
  motivoInhabilitacion: string | null
  reemplazadoPorCodigos: string[]
}

export type SectorUbicacion = {
  sectorOrigen: string
  sectorActual: string
  sectorActualDetalle: string | null
  qrConsultadoEsVigente: boolean
  codigoQrVigente: string | null
}

type Hit =
  | { origen: 'aserradero'; id: bigint }
  | { origen: 're_aserrío'; id: bigint }
  | { origen: 'remanufactura'; id: bigint }

function sectorLabel(origen: ConsultaQrOrigen, remanufacturaSector?: number): string {
  if (origen === 'aserradero') return 'Aserradero'
  if (origen === 're_aserrío') return 'Re-aserrío'
  return `Remanufactura S${remanufacturaSector ?? 1}`
}

function esEnSalida(estado: string | null | undefined): boolean {
  const e = (estado ?? '').toLowerCase()
  return e === PAQUETE_ESTADO_SALIDA || e === 'vendido'
}

function esInactivo(estado: string | null | undefined): boolean {
  return (estado ?? '').toLowerCase() === 'inactivo'
}

function esQrEscaneable(estado: string | null | undefined): boolean {
  const e = (estado ?? 'activo').toLowerCase()
  return e === 'activo' || e === 'en_proceso'
}

function fechaPaquete(fecha: Date | null | undefined, hora: Date | null | undefined): string | null {
  if (!fecha) return null
  return formatEtiquetaProduccionTimestamp(fecha, hora)
}

async function loadAserrioNode(id: bigint, visited: Set<string>): Promise<QrChainNode | null> {
  const key = `a:${id}`
  if (visited.has(key)) return null
  visited.add(key)

  const pak = await prisma.aserrioPaquete.findUnique({
    where: { id },
    select: {
      id: true,
      codigoQr: true,
      etiqueta: true,
      estado: true,
      fecha: true,
      hora: true,
      camaraSecados: { where: { estado: 'en_proceso' }, select: { id: true }, take: 1 },
      salidaLineas: {
        orderBy: { documento: { fechaHora: 'desc' } },
        take: 1,
        select: {
          documento: { select: { numeroDocumento: true, cliente: true, estado: true } },
        },
      },
    },
  })
  if (!pak) return null

  const children: QrChainNode[] = []

  const [reEntradas, remEntradas] = await Promise.all([
    prisma.reaserrioEntrada.findMany({
      where: { aserrioPaqueteId: id },
      select: { reaserrioId: true },
    }),
    prisma.remanufacturaEntrada.findMany({
      where: { aserrioPaqueteId: id },
      select: { remanufacturaId: true },
    }),
  ])

  const reaserrioIds = Array.from(new Set(reEntradas.map((e) => e.reaserrioId)))
  const remanufacturaIds = Array.from(new Set(remEntradas.map((e) => e.remanufacturaId)))

  // Una sola consulta por tipo (antes: una por registro). Se conserva el orden: por registro (orden de entradas)
  // y, dentro de cada registro, por createdAt asc. Los nodos se piden en paralelo: `visited` se marca de forma
  // síncrona al inicio de cada loadXNode, por lo que el resultado es el mismo que en secuencia.
  const [reaserrioPaquetes, remanufacturaPaquetes] = await Promise.all([
    reaserrioIds.length
      ? prisma.reaserrioPaquete.findMany({
          where: { reaserrioId: { in: reaserrioIds } },
          select: { id: true, reaserrioId: true },
          orderBy: { createdAt: 'asc' },
        })
      : Promise.resolve([]),
    remanufacturaIds.length
      ? prisma.remanufacturaPaquete.findMany({
          where: { remanufacturaId: { in: remanufacturaIds } },
          select: { id: true, remanufacturaId: true },
          orderBy: { createdAt: 'asc' },
        })
      : Promise.resolve([]),
  ])

  const reaserrioPromises = reaserrioIds.flatMap((reaserrioId) =>
    reaserrioPaquetes.filter((p) => p.reaserrioId === reaserrioId).map((p) => loadReaserrioNode(p.id, visited))
  )
  const remanufacturaPromises = remanufacturaIds.flatMap((remanufacturaId) =>
    remanufacturaPaquetes
      .filter((p) => p.remanufacturaId === remanufacturaId)
      .map((p) => loadRemanufacturaNode(p.id, visited))
  )
  const [reaserrioChildren, remanufacturaChildren] = await Promise.all([
    Promise.all(reaserrioPromises),
    Promise.all(remanufacturaPromises),
  ])
  for (const child of [...reaserrioChildren, ...remanufacturaChildren]) {
    if (child) children.push(child)
  }

  const salida = pak.salidaLineas[0]?.documento
  const enSalida = esEnSalida(pak.estado)

  return {
    origen: 'aserradero',
    id: pak.id,
    codigoQr: pak.codigoQr,
    etiqueta: pak.etiqueta,
    estado: pak.estado,
    sectorCreacion: 'Aserradero',
    fechaCreacion: fechaPaquete(pak.fecha, pak.hora),
    children,
    enCamaraSecado: pak.camaraSecados.length > 0 && !enSalida && !esInactivo(pak.estado),
    enSalida,
    salidaDetalle: salida
      ? `Doc. ${salida.numeroDocumento}${salida.cliente ? ` — ${salida.cliente}` : ''}`
      : null,
  }
}

async function loadReaserrioNode(id: bigint, visited: Set<string>): Promise<QrChainNode | null> {
  const key = `r:${id}`
  if (visited.has(key)) return null
  visited.add(key)

  const pak = await prisma.reaserrioPaquete.findUnique({
    where: { id },
    select: {
      id: true,
      codigoQr: true,
      etiqueta: true,
      estado: true,
      fecha: true,
      hora: true,
      reaserrioId: true,
      salidaLineas: {
        orderBy: { documento: { fechaHora: 'desc' } },
        take: 1,
        select: {
          documento: { select: { numeroDocumento: true, cliente: true } },
        },
      },
    },
  })
  if (!pak) return null

  const salida = pak.salidaLineas[0]?.documento
  const enSalida = esEnSalida(pak.estado)

  return {
    origen: 're_aserrío',
    id: pak.id,
    codigoQr: pak.codigoQr,
    etiqueta: pak.etiqueta,
    estado: pak.estado,
    sectorCreacion: 'Re-aserrío',
    fechaCreacion: fechaPaquete(pak.fecha, pak.hora),
    children: [],
    enCamaraSecado: false,
    enSalida,
    salidaDetalle: salida
      ? `Doc. ${salida.numeroDocumento}${salida.cliente ? ` — ${salida.cliente}` : ''}`
      : null,
  }
}

async function loadRemanufacturaNode(id: bigint, visited: Set<string>): Promise<QrChainNode | null> {
  const key = `m:${id}`
  if (visited.has(key)) return null
  visited.add(key)

  const pak = await prisma.remanufacturaPaquete.findUnique({
    where: { id },
    select: {
      id: true,
      codigoQr: true,
      etiqueta: true,
      estado: true,
      fecha: true,
      hora: true,
      remanufacturaId: true,
      remanufactura: { select: { sector: true } },
      salidaLineas: {
        orderBy: { documento: { fechaHora: 'desc' } },
        take: 1,
        select: {
          documento: { select: { numeroDocumento: true, cliente: true } },
        },
      },
    },
  })
  if (!pak) return null

  const sectorCreacion = sectorLabel('remanufactura', pak.remanufactura.sector)

  const salida = pak.salidaLineas[0]?.documento
  const enSalida = esEnSalida(pak.estado)

  return {
    origen: 'remanufactura',
    id: pak.id,
    codigoQr: pak.codigoQr,
    etiqueta: pak.etiqueta,
    estado: pak.estado,
    sectorCreacion,
    fechaCreacion: fechaPaquete(pak.fecha, pak.hora),
    children: [],
    enCamaraSecado: false,
    enSalida,
    salidaDetalle: salida
      ? `Doc. ${salida.numeroDocumento}${salida.cliente ? ` — ${salida.cliente}` : ''}`
      : null,
  }
}

async function findRootNode(hit: Hit, visited: Set<string>): Promise<QrChainNode> {
  if (hit.origen === 'aserradero') {
    const node = await loadAserrioNode(hit.id, visited)
    if (!node) throw new Error('Paquete no encontrado')
    return node
  }

  if (hit.origen === 're_aserrío') {
    const pak = await prisma.reaserrioPaquete.findUnique({
      where: { id: hit.id },
      select: {
        reaserrio: {
          select: {
            entradas: { select: { aserrioPaqueteId: true } },
          },
        },
      },
    })
    if (!pak) throw new Error('Paquete no encontrado')

    const entradaIds = pak.reaserrio.entradas.map((e) => e.aserrioPaqueteId)
    if (entradaIds.length > 0) {
      const roots: QrChainNode[] = []
      for (const aid of entradaIds) {
        const root = await loadAserrioNode(aid, visited)
        if (root) roots.push(root)
      }
      if (roots.length === 1) return roots[0]!
      if (roots.length > 1) {
        return mergeRoots(roots, hit)
      }
    }

    const node = await loadReaserrioNode(hit.id, visited)
    if (!node) throw new Error('Paquete no encontrado')
    return node
  }

  const pak = await prisma.remanufacturaPaquete.findUnique({
    where: { id: hit.id },
    select: {
      remanufactura: {
        select: {
          sector: true,
          entradas: { select: { aserrioPaqueteId: true } },
        },
      },
    },
  })
  if (!pak) throw new Error('Paquete no encontrado')

  const entradaIds = pak.remanufactura.entradas.map((e) => e.aserrioPaqueteId)
  if (entradaIds.length > 0) {
    const roots: QrChainNode[] = []
    for (const aid of entradaIds) {
      const root = await loadAserrioNode(aid, visited)
      if (root) roots.push(root)
    }
    if (roots.length === 1) return roots[0]!
    if (roots.length > 1) return mergeRoots(roots, hit)
  }

  const node = await loadRemanufacturaNode(hit.id, visited)
  if (!node) throw new Error('Paquete no encontrado')
  return node
}

/** Varios paquetes de aserradero alimentaron un mismo registro; conserva el árbol que contiene el QR consultado. */
function mergeRoots(roots: QrChainNode[], hit: Hit): QrChainNode {
  const hitKey =
    hit.origen === 're_aserrío'
      ? `r:${hit.id}`
      : hit.origen === 'remanufactura'
        ? `m:${hit.id}`
        : `a:${hit.id}`

  function containsHit(node: QrChainNode): boolean {
    const key =
      node.origen === 'aserradero' ? `a:${node.id}` : node.origen === 're_aserrío' ? `r:${node.id}` : `m:${node.id}`
    if (key === hitKey) return true
    return node.children.some(containsHit)
  }

  const match = roots.find(containsHit)
  return match ?? roots[0]!
}

function flattenChain(root: QrChainNode): QrChainNode[] {
  const out: QrChainNode[] = []
  const seen = new Set<string>()

  function walk(node: QrChainNode) {
    const key =
      node.origen === 'aserradero' ? `a:${node.id}` : node.origen === 're_aserrío' ? `r:${node.id}` : `m:${node.id}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(node)
    for (const c of node.children) walk(c)
  }

  walk(root)
  return out.sort((a, b) => {
    const fa = a.fechaCreacion ?? ''
    const fb = b.fechaCreacion ?? ''
    return fa.localeCompare(fb) || a.codigoQr.localeCompare(b.codigoQr)
  })
}

function childSectorLabel(node: QrChainNode): string {
  if (node.children.length === 0) return ''
  const sectors = Array.from(new Set(node.children.map((c) => c.sectorCreacion)))
  return sectors.join(', ')
}

function buildHistorial(flat: QrChainNode[], codigoConsultado: string): QrHistorialItem[] {
  const historial = flat.map((node, i) => {
    const esConsultado = node.codigoQr === codigoConsultado
    const sectorHijos = childSectorLabel(node)
    const reemplazadoPorCodigos = node.children.map((c) => c.codigoQr)

    let motivoInhabilitacion: string | null = null
    if (esEnSalida(node.estado)) {
      motivoInhabilitacion = 'Paquete vendido — en salida'
    } else if (esInactivo(node.estado)) {
      if (reemplazadoPorCodigos.length > 0) {
        motivoInhabilitacion = `Ingresó a ${sectorHijos || 'otro sector'} — QR reemplazado`
      } else {
        motivoInhabilitacion = 'QR inhabilitado — reemplazado por nueva etiqueta en el mismo sector'
      }
    }

    return {
      orden: i + 1,
      origen: node.origen,
      codigoQr: node.codigoQr,
      etiqueta: node.etiqueta,
      estado: node.estado,
      sectorCreacion: node.sectorCreacion,
      fechaCreacion: node.fechaCreacion,
      esConsultado,
      qrHabilitado: esQrEscaneable(node.estado) && !node.enSalida,
      motivoInhabilitacion,
      reemplazadoPorCodigos,
    }
  })

  for (const item of historial) {
    if (!esInactivo(item.estado) || item.reemplazadoPorCodigos.length > 0) continue
    const replacement = historial.find(
      (h) =>
        h.sectorCreacion === item.sectorCreacion &&
        h.qrHabilitado &&
        h.codigoQr !== item.codigoQr &&
        (h.fechaCreacion ?? '') >= (item.fechaCreacion ?? '')
    )
    if (replacement) {
      item.reemplazadoPorCodigos = [replacement.codigoQr]
    }
  }

  return historial
}

function resolveUbicacion(flat: QrChainNode[], codigoConsultado: string): SectorUbicacion {
  const sectorOrigen = flat[0]?.sectorCreacion ?? '—'

  const candidatos = flat.filter(
    (n) => esEnSalida(n.estado) || n.enCamaraSecado || esQrEscaneable(n.estado)
  )

  const preferidos = candidatos.length > 0 ? candidatos : flat
  const actual = [...preferidos].sort((a, b) => {
    const score = (n: QrChainNode) => {
      if (n.enSalida) return 300
      if (n.enCamaraSecado) return 200
      if (esQrEscaneable(n.estado)) return 100
      return 0
    }
    const ds = score(b) - score(a)
    if (ds !== 0) return ds
    const fa = a.fechaCreacion ?? ''
    const fb = b.fechaCreacion ?? ''
    return fb.localeCompare(fa)
  })[0]

  let sectorActual = actual?.sectorCreacion ?? sectorOrigen
  let sectorActualDetalle: string | null = null

  if (actual?.enSalida) {
    sectorActual = 'Salida'
    sectorActualDetalle = actual.salidaDetalle ?? 'Paquete vendido / despachado'
  } else if (actual?.enCamaraSecado) {
    sectorActual = 'Cámara de secado'
    sectorActualDetalle = 'Paquete en proceso de secado (QR aserradero vigente)'
  }

  const consultado = flat.find((n) => n.codigoQr === codigoConsultado)
  const tieneSucesorActivo = consultado?.children.some(
    (c) => esQrEscaneable(c.estado) || c.enSalida || c.enCamaraSecado
  )

  const qrConsultadoEsVigente = Boolean(
    consultado &&
      esQrEscaneable(consultado.estado) &&
      !consultado.enSalida &&
      !tieneSucesorActivo
  )

  const vigente =
    flat.find((n) => esQrEscaneable(n.estado) && !n.enSalida && n.children.length === 0) ??
    flat.find((n) => n.enCamaraSecado) ??
    flat.find((n) => esEnSalida(n.estado))

  let codigoQrVigente: string | null = null
  if (qrConsultadoEsVigente) {
    codigoQrVigente = codigoConsultado
  } else if (vigente) {
    codigoQrVigente = vigente.codigoQr
    if (!actual?.enSalida && !consultado?.enCamaraSecado) {
      sectorActual = vigente.enCamaraSecado ? 'Cámara de secado' : vigente.sectorCreacion
      if (vigente.enCamaraSecado) {
        sectorActualDetalle = 'Paquete en proceso de secado (QR aserradero vigente)'
      }
    }
  }

  return {
    sectorOrigen,
    sectorActual,
    sectorActualDetalle,
    qrConsultadoEsVigente,
    codigoQrVigente,
  }
}

export async function buildQrChainForHit(hit: Hit, codigoConsultado: string) {
  const visited = new Set<string>()
  const root = await findRootNode(hit, visited)
  let flat = flattenChain(root)
  flat = await appendProductionBatchPeers(flat, visited)
  flat = [...flat].sort((a, b) => {
    const fa = a.fechaCreacion ?? ''
    const fb = b.fechaCreacion ?? ''
    return fa.localeCompare(fb) || a.codigoQr.localeCompare(b.codigoQr)
  })
  const historialQr = buildHistorial(flat, codigoConsultado)
  const ubicacion = resolveUbicacion(flat, codigoConsultado)
  return { historialQr, ubicacion, flat }
}

async function appendProductionBatchPeers(flat: QrChainNode[], visited: Set<string>): Promise<QrChainNode[]> {
  const seen = new Set(
    flat.map((n) =>
      n.origen === 'aserradero' ? `a:${n.id}` : n.origen === 're_aserrío' ? `r:${n.id}` : `m:${n.id}`
    )
  )
  const extra: QrChainNode[] = []

  for (const node of flat) {
    if (node.origen === 're_aserrío') {
      // Hermanos del mismo registro de producción en una sola consulta (antes: findUnique + findMany).
      const batch = await prisma.reaserrioPaquete.findMany({
        where: { reaserrio: { paquetes: { some: { id: node.id } } } },
        select: { id: true },
      })
      const pending = batch.filter((s) => !seen.has(`r:${s.id}`))
      const loaded = await Promise.all(pending.map((s) => loadReaserrioNode(s.id, visited)))
      pending.forEach((s, i) => {
        const n = loaded[i]
        if (n) {
          seen.add(`r:${s.id}`)
          extra.push(n)
        }
      })
    }
    if (node.origen === 'remanufactura') {
      const batch = await prisma.remanufacturaPaquete.findMany({
        where: { remanufactura: { paquetes: { some: { id: node.id } } } },
        select: { id: true },
      })
      const pending = batch.filter((s) => !seen.has(`m:${s.id}`))
      const loaded = await Promise.all(pending.map((s) => loadRemanufacturaNode(s.id, visited)))
      pending.forEach((s, i) => {
        const n = loaded[i]
        if (n) {
          seen.add(`m:${s.id}`)
          extra.push(n)
        }
      })
    }
  }

  return extra.length ? [...flat, ...extra] : flat
}
