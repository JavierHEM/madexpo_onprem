'use client'

import { useMemo, type ReactNode } from 'react'
import { BarList } from './bar-list'
import { ChartPanel } from './chart-panel'

export interface SerieGrafico<T> {
  title: string
  description?: string
  /** Clave de agrupación (máquina, producto, medida…). Vacío → "Sin dato". */
  clave: (row: T) => string | null | undefined
  /** Valor a sumar por fila. */
  valor: (row: T) => number
  /** Para filas con varias líneas (p. ej. entradas por medida): devuelve pares [clave, valor]. */
  desglose?: (row: T) => [string, number][]
  tone?: 'serie1' | 'serie2'
  max?: number
}

function agrupar<T>(rows: T[], serie: SerieGrafico<T>) {
  const mapa = new Map<string, number>()
  for (const r of rows) {
    const pares = serie.desglose ? serie.desglose(r) : [[serie.clave(r) || 'Sin dato', serie.valor(r)] as [string, number]]
    for (const [k, v] of pares) {
      if (!Number.isFinite(v)) continue
      mapa.set(k, (mapa.get(k) ?? 0) + v)
    }
  }
  return Array.from(mapa, ([label, value]) => ({ label, value }))
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value)
}

/**
 * Dos paneles de barras bajo la tabla (layout 2/3 + 1/3), calculados sobre las filas ya filtradas.
 * Se ocultan al imprimir.
 */
export function ResumenGrafico<T>({
  rows,
  principal,
  secundaria,
  formato,
}: {
  rows: T[]
  principal: SerieGrafico<T>
  secundaria?: SerieGrafico<T>
  formato: (n: number) => ReactNode
}) {
  const a = useMemo(() => agrupar(rows, principal), [rows, principal])
  const b = useMemo(() => (secundaria ? agrupar(rows, secundaria) : []), [rows, secundaria])
  const conFormato = (items: { label: string; value: number }[]) => items.map((i) => ({ ...i, display: formato(i.value) }))

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ChartPanel className={secundaria ? 'lg:col-span-2' : 'lg:col-span-3'} title={principal.title} description={principal.description}>
        <BarList items={conFormato(a)} tone={principal.tone ?? 'serie1'} max={principal.max ?? 8} formatOtros={formato} />
      </ChartPanel>
      {secundaria ? (
        <ChartPanel title={secundaria.title} description={secundaria.description}>
          <BarList items={conFormato(b)} tone={secundaria.tone ?? 'serie2'} max={secundaria.max ?? 6} formatOtros={formato} apilado />
        </ChartPanel>
      ) : null}
    </div>
  )
}
