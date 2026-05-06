import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getAserrioProduccionKPIs } from '@/lib/server/aserrio-kpis'
import { AserrioProduccionKPICard } from '@/components/aserrio/aserrio-produccion-kpi-card'
import { AserrioProduccionView } from './aserrio-produccion-view'
import type { ProduccionRow } from './aserrio-produccion-view'

export default async function AserrioProduccionPage() {
  const [kpis, produccionesRaw, machines, productos] = await Promise.all([
    getAserrioProduccionKPIs(),
    prisma.aserrio.findMany({
      where: {
        OR: [{ tipoRegistro: 'produccion' }, { tipoRegistro: null }],
      },
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        maquina: true,
        detalles: {
          include: {
            producto: true,
            paquete: true,
          },
        },
      },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.producto.findMany({
      orderBy: { nombre: 'asc' },
      include: { subcategoria: true },
    }),
  ])

  const pRows: ProduccionRow[] = toPlain(produccionesRaw).map(
    (r: {
      id: unknown
      fecha: string | Date
      total: number
      mts3: unknown
      turno: string | null
      maquina: { nombre: string } | null
      detalles: Array<{
        tipoSalida: string
        cantidad: number
        mts3: unknown
        motivoProduccion: string | null
        producto: { nombre: string; piezasPorPaquete: number | null } | null
        paqueteId: unknown
        paquete: {
          id: unknown
          codigoQr: string
          etiqueta: string
          cantidadPiezas: number
          estado: string | null
          fecha?: string | Date | null
          hora?: string | Date | null
        } | null
      }>
    }) => {
      const detalles = r.detalles || []
      const primerDetalle = detalles[0]
      const totalPiezas =
        detalles.reduce((sum, d) => sum + (d.cantidad || 0), 0) || r.total || 0
      const piezasPorPaquete = primerDetalle?.producto?.piezasPorPaquete ?? null
      const diferencia =
        piezasPorPaquete != null ? piezasPorPaquete - totalPiezas : null
      const detalleConPaquete = detalles.find((d) => d.paqueteId)
      const paquete = detalleConPaquete?.paquete ?? null
      const paqueteId = paquete ? String(paquete.id) : null

      return {
        id: String(r.id),
        fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
        mts3: String(r.mts3),
        maquina: r.maquina?.nombre ?? null,
        turno: r.turno,
        productoNombre:
          primerDetalle?.producto?.nombre ?? primerDetalle?.tipoSalida ?? null,
        piezasPorPaquete,
        diferencia,
        totalPiezas,
        paqueteId,
        paqueteEstado: paquete?.estado ?? null,
        paquete: paquete
          ? {
              codigoQr: paquete.codigoQr,
              etiqueta: paquete.etiqueta,
              cantidadPiezas: paquete.cantidadPiezas,
              fecha: paquete.fecha != null ? String(paquete.fecha) : null,
              hora: paquete.hora != null ? String(paquete.hora) : null,
            }
          : null,
        lineas: detalles.map((d) => ({
          producto: d.producto?.nombre ?? d.tipoSalida ?? '—',
          cantidad: d.cantidad,
          mts3: String(d.mts3),
          motivo: d.motivoProduccion,
        })),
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
        <h1 className="text-3xl font-bold tracking-tight text-foreground">ASERRADERO - PRODUCCIÓN</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Proceso 2: transformar los trozos ya registrados en Consumo en productos (laterales, basas, PT verde,
          paquetes con QR). Desde Producción se trabaja en m³.
        </p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Los paquetes pueden haber pasado antes por otros sectores; aquí se emite el QR de salida de aserradero. Si más
          adelante un proceso genera <strong className="text-foreground">otro</strong> QR para el mismo paquete físico,
          el código anterior debe quedar inhabilitado, venga de aserradero, re-aserrío o remanufactura.
        </p>
      </header>

      <AserrioProduccionKPICard
        cantidadDia={kpis.cantidadDia}
        cantidadMes={kpis.cantidadMes}
        cantidadM3Dia={kpis.cantidadM3Dia}
        cantidadM3Mes={kpis.cantidadM3Mes}
      />

      <AserrioProduccionView
        producciones={pRows}
        machines={machineOpts}
        productos={productoOpts}
      />
    </div>
  )
}
