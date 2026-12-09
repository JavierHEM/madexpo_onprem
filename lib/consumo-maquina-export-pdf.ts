import { jsPDF } from 'jspdf'
import autoTable, { type CellHookData, type RowInput } from 'jspdf-autotable'
import {
  cargarLogoEmpresa,
  dibujarEncabezadoEmpresa,
  dibujarPiePaginas,
  estiloTablaEmpresa,
  margenTablaEmpresa,
  PDF_MARGEN_SUPERIOR_CONTINUACION,
} from '@/lib/pdf-encabezado'
import {
  etiquetaCentroCosto,
  formatRendimiento,
  SIN_CENTRO_COSTO,
  type ConsumoMaquinaReport,
  type MovimientoMaquinaRow,
} from '@/lib/consumo-maquina-report'
import { formatDateCL } from '@/lib/date'

const MARGEN = 12

function m3(n: number): string {
  return n.toLocaleString('es-CL', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

function piezas(n: number): string {
  return n.toLocaleString('es-CL', { maximumFractionDigits: 0 })
}

function fechaTexto(ymd: string): string {
  const [y, m, d] = ymd.split('-')
  return `${d}-${m}-${y}`
}

type DocConTabla = jsPDF & { lastAutoTable?: { finalY: number } }

function finTabla(doc: jsPDF, fallback: number): number {
  return (doc as DocConTabla).lastAutoTable?.finalY ?? fallback
}

/** Título de sección; salta de página si queda poco espacio. */
function tituloSeccion(doc: jsPDF, texto: string, y: number, nuevaPagina = false): number {
  const alto = doc.internal.pageSize.getHeight()
  if (nuevaPagina || y > alto - 40) {
    doc.addPage()
    y = PDF_MARGEN_SUPERIOR_CONTINUACION
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(0)
  doc.text(texto, MARGEN, y + 4)
  return y + 6
}

function nota(doc: jsPDF, texto: string, y: number): number {
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7.5)
  doc.setTextColor(90)
  const lineas = doc.splitTextToSize(texto, doc.internal.pageSize.getWidth() - MARGEN * 2) as string[]
  doc.text(lineas, MARGEN, y + 4)
  doc.setTextColor(0)
  return y + 4 + lineas.length * 3.5
}

/** Alinea el encabezado de las columnas numéricas igual que su contenido (columnStyles no aplica al head). */
function alinearHead(columnas: number[]) {
  return (hook: CellHookData) => {
    if (hook.section === 'head' && columnas.includes(hook.column.index)) hook.cell.styles.halign = 'right'
  }
}

function combinar(...hooks: ((h: CellHookData) => void)[]) {
  return (h: CellHookData) => hooks.forEach((fn) => fn(h))
}

const filaTotal = (hook: CellHookData) => {
  const raw = hook.row.raw as unknown
  if (Array.isArray(raw) && String(raw[0] ?? '').startsWith('Total') && hook.section === 'body') {
    hook.cell.styles.fontStyle = 'bold'
    hook.cell.styles.fillColor = [243, 244, 246]
  }
}

function tablaDetalle(doc: jsPDF, filas: MovimientoMaquinaRow[], y: number) {
  const body: RowInput[] = filas.map((f) => [
    formatDateCL(f.fecha),
    f.turno ?? '',
    f.proceso,
    f.maquina,
    `${f.producto}\n${f.origen}`,
    f.codigoSoftland ?? '',
    etiquetaCentroCosto(f),
    piezas(f.piezas),
    m3(f.m3),
    f.referencia ?? '',
  ])
  if (filas.length) {
    body.push([
      'Total',
      '',
      '',
      '',
      `${filas.length} registros`,
      '',
      '',
      piezas(filas.reduce((s, f) => s + f.piezas, 0)),
      m3(filas.reduce((s, f) => s + f.m3, 0)),
      '',
    ])
  } else {
    body.push([{ content: 'Sin registros en el período.', colSpan: 10, styles: { halign: 'center' } }])
  }
  autoTable(doc, {
    startY: y + 1,
    head: [['Fecha', 'Turno', 'Proceso', 'Máquina', 'Producto / origen', 'Cód. Softland', 'Centro de costo', 'Piezas', 'm³', 'Referencia']],
    body,
    styles: { fontSize: 7, cellPadding: 1.5, valign: 'middle' },
    ...estiloTablaEmpresa(),
    columnStyles: {
      0: { cellWidth: 18 },
      1: { cellWidth: 12 },
      2: { cellWidth: 25 },
      3: { cellWidth: 30 },
      4: { cellWidth: 'auto' },
      5: { cellWidth: 20 },
      6: { cellWidth: 32 },
      7: { cellWidth: 16, halign: 'right' },
      8: { cellWidth: 18, halign: 'right' },
      9: { cellWidth: 28 },
    },
    didParseCell: combinar(filaTotal, alinearHead([7, 8])),
    margin: margenTablaEmpresa(MARGEN),
  })
}

/** PDF del reporte (A4 horizontal, formato corporativo de los reportes de recepción). */
export function construirConsumoMaquinaPdf(
  report: ConsumoMaquinaReport,
  filtrosTexto: string,
  logo: string | null,
  opciones: { incluirDetalle?: boolean } = {}
): jsPDF {
  const incluirDetalle = opciones.incluirDetalle ?? true
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const t = report.totales

  let y = dibujarEncabezadoEmpresa(doc, {
    logo,
    titulo: 'Consumo y rendimiento por máquina',
    lineasExtra: [
      `Período: ${fechaTexto(report.filtros.fechaDesde)} al ${fechaTexto(report.filtros.fechaHasta)}`,
      filtrosTexto,
    ],
    margin: MARGEN,
  })

  y = nota(
    doc,
    'Rendimiento = m³ producidos / m³ consumidos en el período. Los procesos son etapas en cadena (el trozo descortezado se vuelve a consumir en aserradero): no se suman entre sí.',
    y
  )

  // 1. Resumen por proceso
  y = tituloSeccion(doc, 'Resumen por proceso', y + 2)
  autoTable(doc, {
    startY: y + 1,
    head: [['Proceso', 'm³ consumidos', 'm³ producidos', 'Rendimiento']],
    body: report.porProceso.length
      ? report.porProceso.map((p) => [p.proceso, m3(p.m3Consumo), m3(p.m3Produccion), formatRendimiento(p.rendimiento)])
      : [[{ content: 'Sin movimientos en el período.', colSpan: 4, styles: { halign: 'center' } }]],
    styles: { fontSize: 8, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    didParseCell: alinearHead([1, 2, 3]),
    tableWidth: 150,
    margin: margenTablaEmpresa(MARGEN),
  })
  y = finTabla(doc, y + 20)

  // 2. Resumen por máquina
  y = tituloSeccion(doc, 'Resumen por máquina', y + 4)
  autoTable(doc, {
    startY: y + 1,
    head: [['Proceso', 'Máquina', 'Cód.', 'Piezas consumidas', 'm³ consumidos', 'Piezas producidas', 'm³ producidos', 'Rendimiento']],
    body: report.porMaquina.map((m) => [
      m.proceso,
      m.maquina,
      m.maquinaCodigo ?? '',
      piezas(m.piezasConsumo),
      m3(m.m3Consumo),
      piezas(m.piezasProduccion),
      m3(m.m3Produccion),
      formatRendimiento(m.rendimiento),
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
    didParseCell: alinearHead([3, 4, 5, 6, 7]),
    margin: margenTablaEmpresa(MARGEN),
  })
  y = finTabla(doc, y + 20)
  if (report.porMaquina.some((m) => m.proceso === 'Aserradero')) {
    y = nota(
      doc,
      'En aserradero el consumo de trozos se registra en la máquina "Aserradero" y la producción en mesas y stackers: el rendimiento de ese proceso se lee en el resumen por proceso.',
      y
    )
  }

  // 3. Centro de costo
  const centros = Array.from(new Set(report.porCentroCosto.map((c) => c.centroCosto)))
  const valor = (cc: string, tipo: 'Consumo' | 'Producción', k: 'piezas' | 'm3') =>
    report.porCentroCosto.find((c) => c.centroCosto === cc && c.tipo === tipo)?.[k] ?? 0
  y = tituloSeccion(doc, 'Consumo y producción por centro de costo', y + 4)
  autoTable(doc, {
    startY: y + 1,
    head: [['Centro de costo', 'Piezas consumidas', 'm³ consumidos', 'Piezas producidas', 'm³ producidos']],
    body: [
      ...centros.map((cc) => [
        cc,
        piezas(valor(cc, 'Consumo', 'piezas')),
        m3(valor(cc, 'Consumo', 'm3')),
        piezas(valor(cc, 'Producción', 'piezas')),
        m3(valor(cc, 'Producción', 'm3')),
      ]),
      ['Total', piezas(t.piezasConsumo), m3(t.m3Consumo), piezas(t.piezasProduccion), m3(t.m3Produccion)],
    ],
    styles: { fontSize: 8, cellPadding: 2 },
    ...estiloTablaEmpresa(),
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    tableWidth: 190,
    didParseCell: combinar(filaTotal, alinearHead([1, 2, 3, 4])),
    margin: margenTablaEmpresa(MARGEN),
  })
  y = finTabla(doc, y + 20)
  if (centros.includes(SIN_CENTRO_COSTO)) {
    y = nota(doc, `Los trozos no tienen centro de costo en el maestro: aparecen como "${SIN_CENTRO_COSTO}".`, y)
  }

  // 4 y 5. Detalles, cada uno desde una página nueva.
  if (incluirDetalle) {
    y = tituloSeccion(doc, `Detalle de consumo (${report.consumos.length} registros)`, y, true)
    tablaDetalle(doc, report.consumos, y)
    y = tituloSeccion(doc, `Detalle de producción (${report.producciones.length} registros)`, finTabla(doc, y), true)
    tablaDetalle(doc, report.producciones, y)
  }

  dibujarPiePaginas(doc, MARGEN)
  return doc
}

export function nombreArchivoConsumoMaquinaPdf(report: ConsumoMaquinaReport): string {
  return `consumo_rendimiento_maquina_${report.filtros.fechaDesde}_${report.filtros.fechaHasta}.pdf`
}

export async function exportConsumoMaquinaPdf(report: ConsumoMaquinaReport, filtrosTexto: string): Promise<void> {
  const logo = await cargarLogoEmpresa()
  construirConsumoMaquinaPdf(report, filtrosTexto, logo).save(nombreArchivoConsumoMaquinaPdf(report))
}
