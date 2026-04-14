/**
 * Parsea el texto `etiqueta` guardado en BD (`COD … | MQ … | CC … | CAT … | PROD …`).
 */
export type EtiquetaPaqueteParsed = {
  codigo: string
  mq: string
  cc: string
  cat: string
  prod: string
}

export function parseEtiquetaPaquete(etiqueta: string, fallbackCodigo: string): EtiquetaPaqueteParsed {
  const out: EtiquetaPaqueteParsed = {
    codigo: fallbackCodigo.trim(),
    mq: '',
    cc: '',
    cat: '',
    prod: '',
  }
  if (!etiqueta?.trim()) return out
  const partes = etiqueta.split('|').map((s) => s.trim())
  for (const p of partes) {
    if (p.startsWith('COD ')) out.codigo = p.slice(4).trim() || out.codigo
    else if (p.startsWith('MQ ')) out.mq = p.slice(3).trim()
    else if (p.startsWith('CC ')) out.cc = p.slice(3).trim()
    else if (p.startsWith('CAT ')) out.cat = p.slice(4).trim()
    else if (p.startsWith('PROD ')) out.prod = p.slice(5).trim()
  }
  return out
}
