import * as XLSX from 'xlsx'
import { formatDateCL } from '@/lib/date'
import type { RecepcionRow } from '@/lib/recepcion-types'

function fmtMedida(m: string) {
  const s = String(m).trim()
  if (s.includes('"')) return s
  return `${s}"`
}

function resumenRow(r: RecepcionRow) {
  return {
    ID: r.id,
    Fecha: formatDateCL(r.fecha),
    'N° Guía': r.numeroGuia,
    Proveedor: r.proveedor?.nombre ?? '—',
    Predio: r.predio?.nombre ?? '—',
    Patente: r.patente ?? '—',
    Chofer: r.chofer ?? '—',
    'Tipo madera': r.tipoMadera ?? '—',
    'Cantidad (M³ JAS)': r.m3Jas,
    'Rechazados (M³ JAS)': r.m3Rechazo,
    Observaciones: r.observaciones ?? '',
    'Rol predio': r.predioRol ?? '—',
    'Certificación': r.predioCertificacion ?? '—',
  }
}

function detalleRows(rows: RecepcionRow[]) {
  const out: Record<string, string | number>[] = []
  for (const r of rows) {
    for (const d of r.detalles) {
      out.push({
        'ID recepción': r.id,
        Fecha: formatDateCL(r.fecha),
        'N° Guía': r.numeroGuia,
        Proveedor: r.proveedor?.nombre ?? '—',
        Predio: r.predio?.nombre ?? '—',
        Medida: fmtMedida(d.medida),
        Trozo: d.nombre,
        Cantidad: d.cantidad,
        'M³ JAS': parseFloat(d.mts3) || 0,
        'Cant. rechazo': d.cantidadRechazo,
        'M³ JAS rechazo': parseFloat(d.mts3Rechazo) || 0,
      })
    }
  }
  return out
}

function buildWorkbook(rows: RecepcionRow[]) {
  const wb = XLSX.utils.book_new()
  const resumen = XLSX.utils.json_to_sheet(rows.map(resumenRow))
  resumen['!cols'] = [
    { wch: 8 },
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
    { wch: 22 },
    { wch: 12 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 30 },
    { wch: 14 },
    { wch: 22 },
  ]
  XLSX.utils.book_append_sheet(wb, resumen, 'Resumen')

  const detalle = detalleRows(rows)
  if (detalle.length > 0) {
    const wsDet = XLSX.utils.json_to_sheet(detalle)
    wsDet['!cols'] = [
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
      { wch: 28 },
      { wch: 22 },
      { wch: 10 },
      { wch: 24 },
      { wch: 10 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
    ]
    XLSX.utils.book_append_sheet(wb, wsDet, 'Detalle trozos')
  }
  return wb
}

export function exportRecepcionesExcel(rows: RecepcionRow[], fileNameBase: string) {
  const wb = buildWorkbook(rows)
  XLSX.writeFile(wb, `${fileNameBase}.xlsx`)
}

export function exportRecepcionInformeExcel(row: RecepcionRow) {
  const wb = buildWorkbook([row])
  const guia = row.numeroGuia.replace(/[^\w.-]+/g, '_')
  XLSX.writeFile(wb, `recepcion_${row.id}_guia_${guia}.xlsx`)
}
