import {
  EMPRESA_COLOR_PRIMARIO,
  EMPRESA_COLOR_SUAVE,
  EMPRESA_LOGO_ASPECT,
  EMPRESA_LOGO_URL,
  empresaLineas,
} from '@/lib/empresa'

/**
 * Encabezado corporativo para documentos HTML imprimibles: logo, datos de la
 * empresa y título opcional. Usa colores fijos claros (independiente del tema)
 * y fuerza la impresión de fondos/colores.
 */
export function EncabezadoEmpresaPrint({
  titulo,
  subtitulo,
  className,
}: {
  titulo?: string
  subtitulo?: string
  className?: string
}) {
  const lineas = empresaLineas()
  const logoH = 48
  return (
    <header
      className={className}
      style={{
        backgroundColor: '#ffffff',
        color: '#111111',
        borderBottom: `3px solid ${EMPRESA_COLOR_PRIMARIO}`,
        paddingBottom: 10,
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={EMPRESA_LOGO_URL}
          alt="Madexpo"
          height={logoH}
          width={Math.round(logoH * EMPRESA_LOGO_ASPECT)}
          style={{ height: logoH, width: 'auto', flexShrink: 0 }}
        />
        <div style={{ fontSize: 12, lineHeight: 1.35 }}>
          {lineas.map((l, i) => (
            <div key={l} style={{ fontWeight: i === 0 ? 700 : 400 }}>
              {l}
            </div>
          ))}
        </div>
      </div>
      {titulo ? (
        <div
          style={{
            marginTop: 10,
            padding: '6px 10px',
            backgroundColor: EMPRESA_COLOR_SUAVE,
            color: EMPRESA_COLOR_PRIMARIO,
            fontWeight: 700,
            fontSize: 16,
            printColorAdjust: 'exact',
            WebkitPrintColorAdjust: 'exact',
          }}
        >
          {titulo}
          {subtitulo ? (
            <span style={{ marginLeft: 10, fontWeight: 400, fontSize: 12, color: '#374151' }}>{subtitulo}</span>
          ) : null}
        </div>
      ) : null}
    </header>
  )
}
