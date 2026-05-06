import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getReaserrioProduccionKPIs } from '@/lib/server/reaserrio-kpis'
import { ReaserrioProduccionKPICard } from '@/components/reaserrio/reaserrio-produccion-kpi-card'
import { ReaserrioProduccionView } from './reaserrio-produccion-view'
import type { ReaserrioProduccionRow } from './reaserrio-produccion-view'

export default async function ReaserrioProduccionPage() {
  const [kpis, produccionesRaw, machines, productos] = await Promise.all([
    getReaserrioProduccionKPIs(),
    prisma.reaserrio.findMany({
      where: { detalles: { some: {} } },
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        maquina: true,
        detalles: { include: { producto: true } },
        paquetes: true,
      },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.producto.findMany({
      orderBy: { nombre: 'asc' },
      include: { subcategoria: true },
    }),
  ])

  const pRows: ReaserrioProduccionRow[] = toPlain(produccionesRaw).map(
    (r: {
      id: unknown
      fecha: string | Date
      total: number
      mts3: unknown
      maquinaId: unknown
      maquina: { nombre: string } | null
      detalles: Array<{
        id: unknown
        cantidad: number
        mts3: unknown
        productoId: unknown
        producto: { nombre: string; piezasPorPaquete: number | null } | null
      }>
      paquetes: Array<{
        id: unknown
        reaserrioDetalleId: unknown
        codigoQr: string
        etiqueta: string
        cantidadPiezas: number
        fecha?: string | Date | null
        hora?: string | Date | null
      }>
    }) => {
      const detalles = r.detalles || []
      const primerDetalle = detalles[0]
      const totalPiezas = detalles.reduce((sum, d) => sum + (d.cantidad || 0), 0) || r.total || 0
      const piezasPorPaquete = primerDetalle?.producto?.piezasPorPaquete ?? null
      const diferencia = piezasPorPaquete != null ? piezasPorPaquete - totalPiezas : null
      const detId = primerDetalle ? String(primerDetalle.id) : null
      const paquete =
        detId && r.paquetes?.length
          ? r.paquetes.find((p) => String(p.reaserrioDetalleId) === detId) ?? r.paquetes[0]
          : r.paquetes?.[0] ?? null

      return {
        id: String(r.id),
        fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
        mts3: String(r.mts3),
        maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
        maquina: r.maquina?.nombre ?? null,
        productoId: primerDetalle?.productoId != null ? String(primerDetalle.productoId) : null,
        productoNombre: primerDetalle?.producto?.nombre ?? null,
        piezasPorPaquete,
        diferencia,
        totalPiezas,
        paqueteId: paquete ? String(paquete.id) : null,
        paquete: paquete
          ? {
              codigoQr: paquete.codigoQr,
              etiqueta: paquete.etiqueta,
              cantidadPiezas: paquete.cantidadPiezas,
              fecha: paquete.fecha != null ? String(paquete.fecha) : null,
              hora: paquete.hora != null ? String(paquete.hora) : null,
            }
          : null,
      }
    }
  )

  const machineOpts = toPlain(machines).map(
    (m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
      id: String(m.id),
      nombre: m.nombre,
      sector: m.sector ?? null,
      codigo: m.codigo ?? null,
    })
  )
  const productoOpts = toPlain(productos).map(
    (p: {
      id: string
      nombre: string
      mts3: string
      piezasPorPaquete?: number | null
      subcategoria: { nombre: string } | null
    }) => ({
      id: String(p.id),
      nombre: p.nombre,
      mts3: String(p.mts3),
      piezasPorPaquete: p.piezasPorPaquete ?? null,
      subcategoriaNombre: p.subcategoria?.nombre ?? null,
    })
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">RE-ASERRIO — PRODUCCIÓN</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Registro de salida de productos en re-aserrío. Si aplica piezas por paquete, se genera código de paquete con
          prefijo RE-.
        </p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          El ingreso puede asociar paquetes que circularon por otros sectores; al generar un nuevo QR de producción, el
          código que reemplaza (en cualquier módulo) debe quedar inhabilitado para evitar duplicidad de lectura.
        </p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          <strong className="text-foreground">Impregnación / Autoclave:</strong> la salida de producto impregnado puede
          registrarse aquí; en Remanufacturas sector 2 no se usa la Autoclave.
        </p>
      </header>

      <ReaserrioProduccionKPICard
        cantidadDia={kpis.cantidadDia}
        cantidadMes={kpis.cantidadMes}
        cantidadM3Dia={kpis.cantidadM3Dia}
        cantidadM3Mes={kpis.cantidadM3Mes}
      />

      <ReaserrioProduccionView
        producciones={pRows}
        machines={machineOpts}
        productos={productoOpts}
      />
    </div>
  )
}
