import '@/components/aserrio/etiqueta-madexpo.css'

export type PaqueteEtiquetaSheetProps = {
  codigo: string
  mq: string
  cc: string
  cat: string
  prod: string
  fechaLinea: string
  piezasVolLine: string
  qrLarge: string | null
  qrSmall: string | null
  /** Escala en pantalla; impresión siempre 100×100 mm. */
  preview?: boolean
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderPaqueteEtiquetaHtml(props: PaqueteEtiquetaSheetProps): string {
  const {
    codigo,
    mq,
    cc,
    cat,
    prod,
    fechaLinea,
    piezasVolLine,
    qrLarge,
    qrSmall,
  } = props

  const qrLargeImg = qrLarge
    ? `<img class="etiqueta-madexpo__qr-lg" src="${qrLarge}" alt="" width="400" height="400" />`
    : ''
  const qrSmallImg = qrSmall
    ? `<img class="etiqueta-madexpo__qr-sm" src="${qrSmall}" alt="" width="160" height="160" />`
    : ''

  return `<article class="etiqueta-madexpo" data-etiqueta-print>
  <section class="etiqueta-madexpo__upper">
    <header class="etiqueta-madexpo__header">
      <span class="etiqueta-madexpo__brand">Madexpo</span>
      <div class="etiqueta-madexpo__fecha">
        <div>Fecha Producción</div>
        <div class="etiqueta-madexpo__fecha-valor">${escapeHtml(fechaLinea)}</div>
      </div>
    </header>
    <div class="etiqueta-madexpo__main">
      <div class="etiqueta-madexpo__datos">
        <p class="etiqueta-madexpo__codigo">${escapeHtml(codigo)}</p>
        ${mq ? `<p class="etiqueta-madexpo__mq">${escapeHtml(mq)}</p>` : ''}
        ${cc ? `<p class="etiqueta-madexpo__linea">${escapeHtml(cc)}</p>` : ''}
        ${cat ? `<p class="etiqueta-madexpo__linea">${escapeHtml(cat)}</p>` : ''}
        <p class="etiqueta-madexpo__piezas">${escapeHtml(piezasVolLine)}</p>
      </div>
      <div class="etiqueta-madexpo__qr-lg-wrap">${qrLargeImg}</div>
    </div>
    <div class="etiqueta-madexpo__producto">
      <p class="etiqueta-madexpo__producto-nombre">${escapeHtml(prod || '—')}</p>
    </div>
  </section>
  <section class="etiqueta-madexpo__stub">
    <div class="etiqueta-madexpo__qr-sm-wrap">
      ${qrSmallImg}
      <p class="etiqueta-madexpo__codigo-sm">${escapeHtml(codigo)}</p>
    </div>
    <div class="etiqueta-madexpo__pills">
      <div class="etiqueta-madexpo__pill">
        <span class="etiqueta-madexpo__pill-label">Centro Costo </span>
        <span class="etiqueta-madexpo__pill-value">${escapeHtml(cc || '—')}</span>
      </div>
      <div class="etiqueta-madexpo__pill">
        <span class="etiqueta-madexpo__pill-label">Máquina </span>
        <span class="etiqueta-madexpo__pill-value">${escapeHtml(mq || '—')}</span>
      </div>
      <div class="etiqueta-madexpo__pill etiqueta-madexpo__pill--producto">
        <span class="etiqueta-madexpo__pill-label">Nombre Producto </span>
        <span class="etiqueta-madexpo__pill-value">${escapeHtml(prod || '—')}</span>
      </div>
    </div>
  </section>
</article>`
}

export function PaqueteEtiquetaSheet({
  codigo,
  mq,
  cc,
  cat,
  prod,
  fechaLinea,
  piezasVolLine,
  qrLarge,
  qrSmall,
  preview = false,
}: PaqueteEtiquetaSheetProps) {
  return (
    <article
      className={`etiqueta-madexpo${preview ? ' etiqueta-madexpo--preview' : ''}`}
      data-etiqueta-print
    >
      <section className="etiqueta-madexpo__upper">
        <header className="etiqueta-madexpo__header">
          <span className="etiqueta-madexpo__brand">Madexpo</span>
          <div className="etiqueta-madexpo__fecha">
            <div>Fecha Producción</div>
            <div className="etiqueta-madexpo__fecha-valor">{fechaLinea}</div>
          </div>
        </header>

        <div className="etiqueta-madexpo__main">
          <div className="etiqueta-madexpo__datos">
            <p className="etiqueta-madexpo__codigo">{codigo}</p>
            {mq ? <p className="etiqueta-madexpo__mq">{mq}</p> : null}
            {cc ? <p className="etiqueta-madexpo__linea">{cc}</p> : null}
            {cat ? <p className="etiqueta-madexpo__linea">{cat}</p> : null}
            <p className="etiqueta-madexpo__piezas">{piezasVolLine}</p>
          </div>
          <div className="etiqueta-madexpo__qr-lg-wrap">
            {qrLarge ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img className="etiqueta-madexpo__qr-lg" src={qrLarge} alt="" width={400} height={400} />
            ) : null}
          </div>
        </div>

        <div className="etiqueta-madexpo__producto">
          <p className="etiqueta-madexpo__producto-nombre">{prod || '—'}</p>
        </div>
      </section>

      <section className="etiqueta-madexpo__stub">
        <div className="etiqueta-madexpo__qr-sm-wrap">
          {qrSmall ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img className="etiqueta-madexpo__qr-sm" src={qrSmall} alt="" width={160} height={160} />
          ) : null}
          <p className="etiqueta-madexpo__codigo-sm">{codigo}</p>
        </div>
        <div className="etiqueta-madexpo__pills">
          <EtiquetaPill label="Centro Costo" value={cc || '—'} />
          <EtiquetaPill label="Máquina" value={mq || '—'} />
          <EtiquetaPill label="Nombre Producto" value={prod || '—'} emphasize />
        </div>
      </section>
    </article>
  )
}

function EtiquetaPill({
  label,
  value,
  emphasize,
}: {
  label: string
  value: string
  emphasize?: boolean
}) {
  return (
    <div className={`etiqueta-madexpo__pill${emphasize ? ' etiqueta-madexpo__pill--producto' : ''}`}>
      <span className="etiqueta-madexpo__pill-label">{label} </span>
      <span className="etiqueta-madexpo__pill-value">{value}</span>
    </div>
  )
}
