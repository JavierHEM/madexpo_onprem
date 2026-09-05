import { renderPaqueteEtiquetaHtml, type PaqueteEtiquetaSheetProps } from '@/components/aserrio/paquete-etiqueta-sheet'

const ETIQUETA_CSS_HREF = '/etiqueta-madexpo.css'

function buildPrintDocument(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Etiqueta Madexpo</title>
  <link rel="stylesheet" href="${ETIQUETA_CSS_HREF}" />
  <style>
    html, body { width: 100mm; height: 100mm; margin: 0; padding: 0; overflow: hidden; }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`
}

/**
 * Imprime la etiqueta en un iframe dedicado (100×100 mm, 75+25 mm).
 * Respaldo cuando ZPL no está disponible o falla la impresora en red.
 */
export function printPaqueteEtiquetaHtml(props: PaqueteEtiquetaSheetProps): void {
  const html = buildPrintDocument(renderPaqueteEtiquetaHtml(props))
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = 'none'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  if (!doc || !win) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  const cleanup = () => {
    window.setTimeout(() => iframe.remove(), 500)
  }

  const doPrint = () => {
    win.focus()
    win.print()
    cleanup()
  }

  if (doc.readyState === 'complete') {
    window.setTimeout(doPrint, 150)
  } else {
    iframe.onload = () => window.setTimeout(doPrint, 150)
  }
}
