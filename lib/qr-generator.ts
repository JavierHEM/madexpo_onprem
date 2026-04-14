/** Código etiqueta/QR: MM-CC-XXXXX */
export function generatePackageCodeMaquinaCentroCosto(
  codigoMaquina: string,
  codigoCentroCosto: string,
  correlativo: number
): string {
  const mm = (codigoMaquina || '00').toUpperCase().replace(/\s/g, '').slice(0, 4).padEnd(2, '0')
  const cc = (codigoCentroCosto || '01').toUpperCase().replace(/\s/g, '').slice(0, 4).padEnd(2, '0')
  const corr = String(Math.max(1, Math.floor(correlativo))).padStart(5, '0')
  return `${mm}-${cc}-${corr}`
}
