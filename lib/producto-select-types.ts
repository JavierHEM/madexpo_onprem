/** Producto devuelto por búsqueda / carga para selectores en formularios operativos. */
export type ProductoSelectOption = {
  id: string
  nombre: string
  medida: string
  mts3: string
  codSoftland: string | null
  piezasPorPaquete: number | null
  subcategoriaNombre: string | null
}

export function formatProductoSelectLabel(p: Pick<ProductoSelectOption, 'nombre' | 'medida' | 'codSoftland'>) {
  const parts = [p.nombre]
  if (p.medida?.trim()) parts.push(p.medida.trim())
  if (p.codSoftland?.trim()) parts.push(`[${p.codSoftland.trim()}]`)
  return parts.join(' · ')
}
