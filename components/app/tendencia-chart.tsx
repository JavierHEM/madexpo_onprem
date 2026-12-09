'use client'

import { useState } from 'react'
import { Table2, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtFecha, fmtNumero } from '@/lib/formato'

export interface SerieTendencia {
  key: string
  nombre: string
  unidad: string
  /** Clase de fondo de la serie (`bg-serie-1`, `bg-serie-2`). Orden fijo: nunca se recicla. */
  color: string
  fmt: (n: number) => string
}

interface Props<T extends { fecha: string }> {
  title: string
  description?: string
  datos: T[]
  series: [SerieTendencia, SerieTendencia]
  valor: (fila: T, key: string) => number
}

/** Redondea el máximo hacia un valor "limpio" (1, 2, 2,5, 5 × 10^n) para la escala. */
function techoLimpio(n: number) {
  if (n <= 0) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(n)))
  const f = n / exp
  const paso = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return paso * exp
}

function diaCorto(ymd: string) {
  return `${ymd.slice(8, 10)}-${ymd.slice(5, 7)}`
}

/**
 * Barras agrupadas por día (dos series, un solo eje). Tooltip al pasar el mouse,
 * leyenda con totales del período y vista de tabla alternativa.
 */
export function TendenciaChart<T extends { fecha: string }>({ title, description, datos, series, valor }: Props<T>) {
  const [verTabla, setVerTabla] = useState(false)
  const [activo, setActivo] = useState<number | null>(null)

  const maximo = techoLimpio(Math.max(0, ...datos.flatMap((d) => series.map((s) => valor(d, s.key)))))
  const totales = series.map((s) => datos.reduce((acc, d) => acc + valor(d, s.key), 0))
  const sinDatos = totales.every((t) => t === 0)
  const lineas = [1, 0.5, 0]

  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm print:hidden">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => setVerTabla((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-pressed={verTabla}
        >
          {verTabla ? <BarChart3 className="h-3.5 w-3.5" aria-hidden /> : <Table2 className="h-3.5 w-3.5" aria-hidden />}
          {verTabla ? 'Ver gráfico' : 'Ver tabla'}
        </button>
      </header>

      {/* Leyenda con totales del período (etiqueta directa de cada serie) */}
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {series.map((s, i) => (
          <li key={s.key} className="flex items-center gap-1.5 text-muted-foreground">
            <span className={cn('h-2.5 w-2.5 rounded-sm', s.color)} aria-hidden />
            <span className="text-foreground">{s.nombre}</span>
            <span className="tabular-nums">
              {s.fmt(totales[i])} {s.unidad}
            </span>
          </li>
        ))}
      </ul>

      {verTabla ? (
        <div className="max-h-56 overflow-auto rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-1.5 text-left font-semibold">Fecha</th>
                {series.map((s) => (
                  <th key={s.key} className="px-3 py-1.5 text-right font-semibold">
                    {s.nombre} ({s.unidad})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {datos.map((d) => (
                <tr key={d.fecha} className="border-t border-border">
                  <td className="px-3 py-1.5">{fmtFecha(d.fecha)}</td>
                  {series.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">
                      {s.fmt(valor(d, s.key))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : sinDatos ? (
        <p className="flex h-44 items-center justify-center text-sm text-muted-foreground">
          Sin movimiento en el período.
        </p>
      ) : (
        <div className="flex gap-2">
          {/* Eje Y (recesivo) */}
          <div className="relative h-44 w-12 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
            {lineas.map((f) => (
              <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
                {fmtNumero(maximo * f, maximo * f < 10 && f > 0 ? 1 : 0)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-44" onMouseLeave={() => setActivo(null)}>
              {lineas.map((f) => (
                <div
                  key={f}
                  className={cn('absolute inset-x-0 border-t', f === 0 ? 'border-border' : 'border-dashed border-border/60')}
                  style={{ top: `${(1 - f) * 100}%` }}
                  aria-hidden
                />
              ))}
              <div className="absolute inset-0 flex">
                {datos.map((d, i) => (
                  <div
                    key={d.fecha}
                    className={cn('relative flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] rounded-sm', activo === i && 'bg-muted/70')}
                    onMouseEnter={() => setActivo(i)}
                    onFocus={() => setActivo(i)}
                    onBlur={() => setActivo(null)}
                    tabIndex={0}
                    aria-label={`${fmtFecha(d.fecha)}: ${series.map((s) => `${s.nombre} ${s.fmt(valor(d, s.key))} ${s.unidad}`).join(', ')}`}
                  >
                    {series.map((s) => {
                      const v = valor(d, s.key)
                      return (
                        <span
                          key={s.key}
                          className={cn('block w-[34%] max-w-[14px] rounded-t-[4px]', s.color)}
                          style={{ height: v > 0 ? `max(2px, ${(v / maximo) * 100}%)` : 0 }}
                        />
                      )
                    })}
                    {activo === i ? (
                      <div
                        role="tooltip"
                        className={cn(
                          'pointer-events-none absolute bottom-full z-10 mb-1 w-max rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md',
                          i > datos.length / 2 ? 'right-0' : 'left-0'
                        )}
                      >
                        <p className="mb-1 font-semibold text-popover-foreground">{fmtFecha(d.fecha)}</p>
                        {series.map((s) => (
                          <p key={s.key} className="flex items-center gap-1.5 text-muted-foreground">
                            <span className={cn('h-2 w-2 rounded-sm', s.color)} aria-hidden />
                            {s.nombre}:
                            <span className="font-semibold tabular-nums text-popover-foreground">
                              {s.fmt(valor(d, s.key))}
                            </span>
                            {s.unidad}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
            {/* Eje X: cada dos días + hoy */}
            <div className="mt-1 flex text-[10px] text-muted-foreground">
              {datos.map((d, i) => (
                <span key={d.fecha} className="flex-1 text-center tabular-nums">
                  {i === datos.length - 1 ? 'Hoy' : (datos.length - 1 - i) % 2 === 0 ? diaCorto(d.fecha) : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
