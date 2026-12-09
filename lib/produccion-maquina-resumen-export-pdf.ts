import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { fmtEntero, fmtM3, fmtM3Jas } from '@/lib/formato'
import {
  esM3Jas,
  nombreArchivoResumenProduccion,
  periodoResumenProduccion,
  type ResumenProduccionFiltros,
  type ResumenProduccionReport,
} from '@/lib/produccion-maquina-resumen-report'
import {
  cargarLogoEmpresa,
  dibujarEncabezadoEmpresa,
  dibujarPiePaginas,
  estiloTablaEmpresa,
  margenTablaEmpresa,
} from '@/lib/pdf-encabezado'

export function construirResumenProduccionPdf(
  report: ResumenProduccionReport,
  filtros: ResumenProduccionFiltros,
  filtrosTexto: string,
  logo: string | null
): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const margin = 14
  const y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Resumen de producción por máquina',
    lineasExtra: [periodoResumenProduccion(filtros.fechaDesde, filtros.fechaHasta), filtrosTexto],
    margin,
  })

  const body: string[][] = report.filas.map((f) => [
    f.proceso,
    f.maquina,
    f.codigo,
    fmtEntero(f.registros),
    fmtEntero(f.piezas),
    esM3Jas(f.proceso) ? fmtM3Jas(f.m3) : fmtM3(f.m3),
    fmtEntero(f.paquetes),
  ])
  if (report.filas.length > 0) {
    body.push([
      'Totales',
      '',
      '',
      fmtEntero(report.totales.registros),
      fmtEntero(report.totales.piezas),
      report.totales.m3 === null
        ? '—'
        : report.filas[0] && esM3Jas(report.filas[0].proceso)
          ? fmtM3Jas(report.totales.m3)
          : fmtM3(report.totales.m3),
      fmtEntero(report.totales.paquetes),
    ])
  }

  autoTable(doc, {
    startY: y,
    head: [['Proceso', 'Máquina', 'Código', 'Registros', 'Total piezas', 'Total m³', 'Paquetes']],
    body,
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
    ...estiloTablaEmpresa(),
    didParseCell(hook) {
      const row = body[hook.row.index]
      if (hook.section === 'body' && row && row[0] === 'Totales') {
        hook.cell.styles.fontStyle = 'bold'
        hook.cell.styles.fillColor = [243, 244, 246]
      }
    },
    margin: margenTablaEmpresa(margin),
  })

  if (report.totales.m3 === null && report.filas.length > 0) {
    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text('El total de m³ no se suma entre procesos distintos: son etapas en cadena.', margin, finalY + 5)
  }

  dibujarPiePaginas(doc)
  return doc
}

export async function exportResumenProduccionPdf(
  report: ResumenProduccionReport,
  filtros: ResumenProduccionFiltros,
  filtrosTexto: string
): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirResumenProduccionPdf(report, filtros, filtrosTexto, logo).save(nombreArchivoResumenProduccion(filtros, 'pdf'))
}
