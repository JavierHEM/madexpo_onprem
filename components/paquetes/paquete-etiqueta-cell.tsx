import { parseEtiquetaPaquete } from '@/lib/parse-etiqueta-paquete'
import { cn } from '@/lib/utils'

/** Celda de tabla: código QR destacado, producto y metadatos (MQ, CC, CAT) legibles. */
export function PaqueteEtiquetaCell({
  codigoQr,
  etiqueta,
  className,
  compact = false,
}: {
  codigoQr: string
  etiqueta: string
  className?: string
  /** Vista densa para filas de tabla */
  compact?: boolean
}) {
  const p = parseEtiquetaPaquete(etiqueta, codigoQr)
  const meta = [p.mq, p.cc, p.cat].filter(Boolean)

  if (compact) {
    const metaLine = meta.join(' · ')
    return (
      <div className={cn('min-w-0 max-w-[280px] space-y-0', className)}>
        <p className="font-mono text-xs font-semibold leading-tight text-foreground">{p.codigo}</p>
        {p.prod ? (
          <p className="text-xs leading-tight text-foreground line-clamp-1" title={p.prod}>
            {p.prod}
          </p>
        ) : null}
        {metaLine ? (
          <p className="text-[11px] leading-tight text-muted-foreground line-clamp-1" title={metaLine}>
            {metaLine}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className={cn('min-w-[12rem] max-w-md space-y-1 py-0.5', className)}>
      <p className="font-mono text-sm font-semibold tracking-tight text-foreground">{p.codigo}</p>
      {p.prod ? (
        <p className="text-sm font-medium leading-snug text-foreground line-clamp-2" title={p.prod}>
          {p.prod}
        </p>
      ) : etiqueta.trim() && !etiqueta.includes('|') ? (
        <p className="text-sm text-muted-foreground line-clamp-2" title={etiqueta}>
          {etiqueta}
        </p>
      ) : null}
      {meta.length > 0 ? (
        <dl className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {p.mq ? (
            <div className="inline-flex gap-1">
              <dt className="font-medium">Máq.</dt>
              <dd>{p.mq}</dd>
            </div>
          ) : null}
          {p.cc ? (
            <div className="inline-flex gap-1">
              <dt className="font-medium">CC</dt>
              <dd>{p.cc}</dd>
            </div>
          ) : null}
          {p.cat ? (
            <div className="inline-flex gap-1 min-w-0">
              <dt className="shrink-0 font-medium">Cat.</dt>
              <dd className="truncate" title={p.cat}>
                {p.cat}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </div>
  )
}
