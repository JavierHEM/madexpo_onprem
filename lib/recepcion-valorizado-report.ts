export type ValorizadoRecepcionInput = {
  predioId: string | null
  predioNombre: string | null
  predioRol: string | null
  montoBono: number
  montoFlete: number
  precioM3Jas: number
  extras: { concepto: string; monto: number }[]
  detalles: {
    medida: string
    cantidad: number
    mts3: number
  }[]
}

export type ValorizadoDiametroRow = {
  diametro: string
  cantidad: number
  mts3: number
  valorCosecha: number
}

export type ValorizadoExtraRow = {
  concepto: string
  monto: number
}

export type ValorizadoPredio = {
  predioId: string
  predioNombre: string
  predioRol: string
  diametros: ValorizadoDiametroRow[]
  cantidad: number
  mts3: number
  montoRecepcion: number
  montoFlete: number
  montoBono: number
  extras: ValorizadoExtraRow[]
  totalExtras: number
  montoFactura: number
}

export type ValorizadoReport = {
  anio: number
  mes: number
  mesLabel: string
  proveedorId: string
  proveedorNombre: string
  proveedorRut: string
  /** Precios distintos aplicados a las guías del mes. Uno solo si no hubo cambio en el período. */
  preciosAplicados: number[]
  predios: ValorizadoPredio[]
  totales: {
    cantidad: number
    mts3: number
    montoRecepcion: number
    montoFlete: number
    montoBono: number
    totalExtrasLineas: number
    totalExtras: number
    montoFactura: number
  }
}

const SIN_PREDIO = 'sin-predio'

function pesos(n: number): number {
  return Math.round(n)
}

function diametroOf(medida: string): { key: string; label: string; sort: number } {
  const n = parseFloat(String(medida).replace(/[^\d.,]/g, '').replace(',', '.')) || 0
  if (!n) {
    const label = medida.trim() || '—'
    return { key: label, label, sort: Number.POSITIVE_INFINITY }
  }
  const label = Number.isInteger(n) ? String(n) : String(n)
  return { key: label, label, sort: n }
}

export function formatPesosCL(value: number): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(pesos(value))
}

export function mesLabelRecepcion(anio: number, mes: number): string {
  const label = new Date(anio, mes - 1, 1).toLocaleDateString('es-CL', {
    month: 'long',
    year: 'numeric',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function buildRecepcionValorizadoReport(input: {
  anio: number
  mes: number
  proveedorId: string
  proveedorNombre: string
  proveedorRut: string
  recepciones: ValorizadoRecepcionInput[]
}): ValorizadoReport {
  const preciosAplicados = Array.from(
    new Set(input.recepciones.map((r) => Math.round(r.precioM3Jas)))
  ).sort((a, b) => a - b)

  type Acc = {
    predioId: string
    predioNombre: string
    predioRol: string
    cantidad: number
    mts3: number
    montoFlete: number
    montoBono: number
    extras: Map<string, number>
    byDiametro: Map<string, { label: string; sort: number; cantidad: number; mts3: number; valor: number }>
  }

  const groups = new Map<string, Acc>()

  for (const recepcion of input.recepciones) {
    const predioId = recepcion.predioId ?? SIN_PREDIO
    let acc = groups.get(predioId)
    if (!acc) {
      acc = {
        predioId,
        predioNombre: recepcion.predioNombre?.trim() || 'Sin predio',
        predioRol: recepcion.predioRol?.trim() || '—',
        cantidad: 0,
        mts3: 0,
        montoFlete: 0,
        montoBono: 0,
        extras: new Map(),
        byDiametro: new Map(),
      }
      groups.set(predioId, acc)
    }
    acc.montoFlete += recepcion.montoFlete || 0
    acc.montoBono += recepcion.montoBono || 0
    for (const extra of recepcion.extras) {
      const concepto = extra.concepto.trim()
      if (!concepto) continue
      acc.extras.set(concepto, (acc.extras.get(concepto) ?? 0) + (extra.monto || 0))
    }
    for (const detalle of recepcion.detalles) {
      const cantidad = detalle.cantidad || 0
      const mts3 = detalle.mts3 || 0
      if (cantidad <= 0 && mts3 <= 0) continue
      const diam = diametroOf(detalle.medida)
      acc.cantidad += cantidad
      acc.mts3 += mts3
      const row = acc.byDiametro.get(diam.key) ?? {
        label: diam.label,
        sort: diam.sort,
        cantidad: 0,
        mts3: 0,
        valor: 0,
      }
      row.cantidad += cantidad
      row.mts3 += mts3
      row.valor += mts3 * (recepcion.precioM3Jas || 0)
      acc.byDiametro.set(diam.key, row)
    }
  }

  const predios: ValorizadoPredio[] = Array.from(groups.values())
    .map((g) => {
      const diametros = Array.from(g.byDiametro.values())
        .sort((a, b) => a.sort - b.sort || a.label.localeCompare(b.label, 'es-CL'))
        .map((d) => ({
          diametro: d.label,
          cantidad: d.cantidad,
          mts3: d.mts3,
          valorCosecha: pesos(d.valor),
        }))
      const montoRecepcion = diametros.reduce((sum, d) => sum + d.valorCosecha, 0)
      const montoFlete = pesos(g.montoFlete)
      const montoBono = pesos(g.montoBono)
      const extras = Array.from(g.extras.entries())
        .map(([concepto, monto]) => ({ concepto, monto: pesos(monto) }))
        .sort((a, b) => a.concepto.localeCompare(b.concepto, 'es-CL'))
      const totalExtrasLineas = extras.reduce((sum, e) => sum + e.monto, 0)
      const totalExtras = montoFlete + montoBono + totalExtrasLineas
      return {
        predioId: g.predioId,
        predioNombre: g.predioNombre,
        predioRol: g.predioRol,
        diametros,
        cantidad: g.cantidad,
        mts3: g.mts3,
        montoRecepcion,
        montoFlete,
        montoBono,
        extras,
        totalExtras,
        montoFactura: montoRecepcion + totalExtras,
      }
    })
    .sort((a, b) => a.predioNombre.localeCompare(b.predioNombre, 'es-CL'))

  const totales = predios.reduce(
    (acc, p) => ({
      cantidad: acc.cantidad + p.cantidad,
      mts3: acc.mts3 + p.mts3,
      montoRecepcion: acc.montoRecepcion + p.montoRecepcion,
      montoFlete: acc.montoFlete + p.montoFlete,
      montoBono: acc.montoBono + p.montoBono,
      totalExtrasLineas: acc.totalExtrasLineas + p.extras.reduce((s, e) => s + e.monto, 0),
      totalExtras: acc.totalExtras + p.totalExtras,
      montoFactura: acc.montoFactura + p.montoFactura,
    }),
    {
      cantidad: 0,
      mts3: 0,
      montoRecepcion: 0,
      montoFlete: 0,
      montoBono: 0,
      totalExtrasLineas: 0,
      totalExtras: 0,
      montoFactura: 0,
    }
  )

  return {
    anio: input.anio,
    mes: input.mes,
    mesLabel: mesLabelRecepcion(input.anio, input.mes),
    proveedorId: input.proveedorId,
    proveedorNombre: input.proveedorNombre,
    proveedorRut: input.proveedorRut,
    preciosAplicados,
    predios,
    totales,
  }
}
