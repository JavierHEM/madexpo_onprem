'use client'

import { useMemo, useState } from 'react'
import { Boxes, Layers, Ruler } from 'lucide-react'
import { toast } from 'sonner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import {
  Chip,
  ExportButtons,
  FilterBar,
  FilterField,
  KpiCard,
  KpiGrid,
  MultiSelect,
  PageHeader,
  TableEmptyRow,
  TableShell,
} from '@/components/app'
import { getLocalDateISO } from '@/lib/date'
import { fmtCantidad, fmtEntero, fmtFecha, fmtM3 } from '@/lib/formato'
import {
  agruparStock,
  diasEnPlanta,
  filtrarStock,
  STOCK_ORIGENES,
  STOCK_UBICACION_CAMARA,
  totalesStock,
  type StockPlantaRow,
} from '@/lib/stock-planta-report'

/** Máximo de paquetes dibujados en pantalla; el Excel lleva todos. */
const LIMITE_DETALLE = 500

function opciones(valores: string[]) {
  return Array.from(new Set(valores))
    .sort((a, b) => a.localeCompare(b, 'es-CL'))
    .map((v) => ({ value: v, label: v }))
}

export function StockPlantaReportClient({ rows }: { rows: StockPlantaRow[] }) {
  const [origenes, setOrigenes] = useState<string[]>([])
  const [subcategorias, setSubcategorias] = useState<string[]>([])
  const [productos, setProductos] = useState<string[]>([])
  const [centrosCosto, setCentrosCosto] = useState<string[]>([])
  const [busquedaQr, setBusquedaQr] = useState('')
  const hoy = useMemo(() => getLocalDateISO(), [])

  const filtros = useMemo(
    () => ({ origenes, subcategorias, productos, centrosCosto, busquedaQr }),
    [origenes, subcategorias, productos, centrosCosto, busquedaQr]
  )
  const filas = useMemo(() => filtrarStock(rows, filtros), [rows, filtros])
  const tot = useMemo(() => totalesStock(filas), [filas])
  const porCC = useMemo(() => agruparStock(filas, (r) => r.centroCosto), [filas])
  const porProducto = useMemo(() => agruparStock(filas, (r) => r.producto), [filas])
  const enCamara = useMemo(() => filas.filter((r) => r.ubicacion === STOCK_UBICACION_CAMARA).length, [filas])

  const opOrigen = STOCK_ORIGENES.map((o) => ({ value: o, label: o }))
  const opSub = useMemo(() => opciones(rows.map((r) => r.subcategoria)), [rows])
  const opProd = useMemo(() => opciones(rows.map((r) => r.producto)), [rows])
  const opCC = useMemo(() => opciones(rows.map((r) => r.centroCosto)), [rows])

  async function exportExcel() {
    if (filas.length === 0) {
      toast.error('No hay datos para exportar con los filtros actuales.')
      return
    }
    ;(await import('@/lib/stock-planta-export')).exportStockPlantaExcel(filas, filtros, hoy)
  }

  const visibles = filas.slice(0, LIMITE_DETALLE)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock en planta"
        description="Paquetes producidos que siguen activos: no consumidos por otro proceso ni despachados en una salida confirmada. Incluye los paquetes en cámara de secado."
        back={{ href: '/dashboard/reportes', label: 'Volver a reportes' }}
        actions={<ExportButtons onExcel={exportExcel} disabled={filas.length === 0} />}
      />

      <FilterBar>
        <FilterField label="Proceso de origen" htmlFor="stock-origen">
          <MultiSelect id="stock-origen" options={opOrigen} selected={origenes} onChange={setOrigenes} todasLabel="Todos los procesos" plural="procesos" />
        </FilterField>
        <FilterField label="Subcategoría" htmlFor="stock-sub">
          <MultiSelect id="stock-sub" options={opSub} selected={subcategorias} onChange={setSubcategorias} todasLabel="Todas las subcategorías" plural="subcategorías" />
        </FilterField>
        <FilterField label="Producto" htmlFor="stock-prod">
          <MultiSelect id="stock-prod" options={opProd} selected={productos} onChange={setProductos} todasLabel="Todos los productos" plural="productos" />
        </FilterField>
        <FilterField label="Centro de costo" htmlFor="stock-cc">
          <MultiSelect id="stock-cc" options={opCC} selected={centrosCosto} onChange={setCentrosCosto} todasLabel="Todos los centros" plural="centros" />
        </FilterField>
        <FilterField label="Código QR" htmlFor="stock-qr">
          <Input id="stock-qr" value={busquedaQr} onChange={(e) => setBusquedaQr(e.target.value)} placeholder="Buscar código…" className="w-48" />
        </FilterField>
      </FilterBar>

      <KpiGrid cols={3}>
        <KpiCard label="Paquetes en stock" value={fmtEntero(tot.paquetes)} icon={Boxes} tone="primary" hint={enCamara > 0 ? `${fmtEntero(enCamara)} en cámara de secado` : undefined} />
        <KpiCard label="Piezas" value={fmtEntero(tot.piezas)} icon={Layers} />
        <KpiCard label="Volumen (m³)" value={fmtM3(tot.m3)} icon={Ruler} tone="madera" />
      </KpiGrid>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ResumenTabla titulo="Por centro de costo" etiqueta="Centro de costo" grupos={porCC} tot={tot} />
        <ResumenTabla titulo="Por producto" etiqueta="Producto" grupos={porProducto} tot={tot} />
      </div>

      <TableShell
        title="Detalle de paquetes"
        meta={<Chip tone="madera">{fmtCantidad(filas.length, 'paquete', 'paquetes')}</Chip>}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código QR</TableHead>
              <TableHead>Proceso</TableHead>
              <TableHead>Producción</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Dimensiones</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="text-right">m³</TableHead>
              <TableHead className="text-right">Días</TableHead>
              <TableHead>Ubicación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.length === 0 ? (
              <TableEmptyRow colSpan={9}>No hay paquetes en stock con los filtros seleccionados.</TableEmptyRow>
            ) : (
              visibles.map((r) => (
                <TableRow key={`${r.origen}-${r.codigoQr}`}>
                  <TableCell className="font-mono text-xs">{r.codigoQr}</TableCell>
                  <TableCell>{r.origen}</TableCell>
                  <TableCell>{fmtFecha(r.fecha)}</TableCell>
                  <TableCell className="max-w-[220px] truncate" title={r.producto}>{r.producto}</TableCell>
                  <TableCell className="text-xs">{r.dimensiones ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(r.piezas)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(r.m3)}</TableCell>
                  <TableCell className="text-right tabular-nums">{diasEnPlanta(r.fecha, hoy) ?? '—'}</TableCell>
                  <TableCell>
                    {r.ubicacion === STOCK_UBICACION_CAMARA ? <Chip tone="madera">{r.ubicacion}</Chip> : r.ubicacion}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {filas.length > LIMITE_DETALLE ? (
          <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            Se muestran los primeros {fmtEntero(LIMITE_DETALLE)} de {fmtEntero(filas.length)} paquetes. El Excel incluye todos.
          </p>
        ) : null}
      </TableShell>
    </div>
  )
}

function ResumenTabla({
  titulo,
  etiqueta,
  grupos,
  tot,
}: {
  titulo: string
  etiqueta: string
  grupos: ReturnType<typeof agruparStock>
  tot: ReturnType<typeof totalesStock>
}) {
  return (
    <TableShell title={titulo} meta={<Chip tone="madera">{fmtEntero(grupos.length)}</Chip>}>
      <div className="max-h-96 overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{etiqueta}</TableHead>
              <TableHead className="text-right">Paquetes</TableHead>
              <TableHead className="text-right">Piezas</TableHead>
              <TableHead className="text-right">m³</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grupos.length === 0 ? (
              <TableEmptyRow colSpan={4}>Sin datos.</TableEmptyRow>
            ) : (
              <>
                {grupos.map((g) => (
                  <TableRow key={g.clave}>
                    <TableCell className="max-w-[260px] truncate" title={g.clave}>{g.clave}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(g.paquetes)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtEntero(g.piezas)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtM3(g.m3)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                  <TableCell>Total general</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(tot.paquetes)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtEntero(tot.piezas)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtM3(tot.m3)}</TableCell>
                </TableRow>
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </TableShell>
  )
}
