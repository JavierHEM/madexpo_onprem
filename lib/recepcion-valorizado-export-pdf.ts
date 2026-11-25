import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  cargarLogoEmpresa,
  dibujarEncabezadoEmpresa,
  dibujarPiePaginas,
  estiloTablaEmpresa,
  margenTablaEmpresa,
} from '@/lib/pdf-encabezado'
import { formatNumberChile } from '@/lib/format'
import { formatPesosCL, type ValorizadoReport } from '@/lib/recepcion-valorizado-report'

function fileName(report: ValorizadoReport): string {
  const mes = String(report.mes).padStart(2, '0')
  return `valorizado_recepcion_${report.anio}-${mes}.pdf`
}

export function construirRecepcionValorizadoPdf(report: ValorizadoReport, logo: string | null): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const margin = 14
  const precioTxt =
    report.preciosAplicados.length === 1
      ? `Precio pactado ${formatPesosCL(report.preciosAplicados[0] ?? 0)} / m³ JAS`
      : report.preciosAplicados.length > 1
        ? `Precios del mes: ${report.preciosAplicados.map((precio) => formatPesosCL(precio)).join(', ')}`
        : 'Sin precio pactado en las guías del mes'
  let y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Valorizado de recepción',
    lineasExtra: [`${report.proveedorNombre} · RUT ${report.proveedorRut}`, report.mesLabel, precioTxt],
    margin,
  })
  y -= 6

  if (report.predios.length === 0) {
    y += 10
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text('Sin recepciones en el mes seleccionado.', margin, y)
    dibujarPiePaginas(doc)
    return doc
  }

  for (const predio of report.predios) {
    if (y > 240) {
      doc.addPage()
      y = 16
    }
    y += 8
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(`${predio.predioNombre} · Rol ${predio.predioRol}`, margin, y)

    const body = predio.diametros.map((d) => [
      d.diametro,
      String(d.cantidad),
      formatNumberChile(d.mts3, 3),
      formatPesosCL(d.valorCosecha),
    ])
    body.push([
      'Total trozos',
      String(predio.cantidad),
      formatNumberChile(predio.mts3, 3),
      formatPesosCL(predio.montoRecepcion),
    ])

    autoTable(doc, {
      startY: y + 3,
      head: [['Diámetro', 'Cantidad trozos', 'm³ JAS', 'Valor cosecha']],
      body,
      styles: { fontSize: 8, cellPadding: 2 },
      ...estiloTablaEmpresa(),
      margin: margenTablaEmpresa(margin),
    })

    const pie: string[][] = [
      ['Monto recepción', formatPesosCL(predio.montoRecepcion)],
      ['Flete', formatPesosCL(predio.montoFlete)],
      ['Bono', formatPesosCL(predio.montoBono)],
    ]
    for (const extra of predio.extras) {
      pie.push([extra.concepto, formatPesosCL(extra.monto)])
    }
    pie.push(['Total condiciones extras', formatPesosCL(predio.totalExtras)])
    pie.push(['Monto factura', formatPesosCL(predio.montoFactura)])

    const after = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20
    autoTable(doc, {
      startY: after + 2,
      body: pie,
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 1: { halign: 'right' } },
      margin: margenTablaEmpresa(margin),
      didParseCell(hook) {
        const label = String(pie[hook.row.index]?.[0] ?? '')
        if (label === 'Monto factura' || label === 'Total condiciones extras') {
          hook.cell.styles.fontStyle = 'bold'
        }
      },
    })
    y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? after
  }

  dibujarPiePaginas(doc)

  return doc
}

export async function exportRecepcionValorizadoPdf(report: ValorizadoReport): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirRecepcionValorizadoPdf(report, logo).save(fileName(report))
}
