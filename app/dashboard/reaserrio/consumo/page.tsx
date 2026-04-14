import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getReaserrioConsumoKPIs } from '@/lib/server/reaserrio-kpis'
import { ReaserrioConsumoKPICard } from '@/components/reaserrio/reaserrio-consumo-kpi-card'
import { ReaserrioConsumoView } from './reaserrio-consumo-view'

export default async function ReaserrioConsumoPage() {
  const [kpis, machines, registros] = await Promise.all([
    getReaserrioConsumoKPIs(),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.reaserrio.findMany({
      where: { entradas: { some: {} } },
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        maquina: true,
        entradas: { include: { aserrioPaquete: true } },
      },
    }),
  ])

  const machineOpts = toPlain(machines).map(
    (m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
      id: String(m.id),
      nombre: m.nombre,
      sector: m.sector ?? null,
      codigo: m.codigo ?? null,
    })
  )

  const regs = toPlain(registros).map(
    (r: {
      id: unknown
      fecha: string | Date
      maquinaId: unknown
      observaciones: string | null
      total: number
      mts3: unknown
      maquina: { nombre: string } | null
      entradas: {
        cantidad: number
        mts3: unknown
        aserrioPaqueteId: unknown
        aserrioPaquete: { etiqueta: string; codigoQr: string }
      }[]
    }) => ({
      id: String(r.id),
      fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
      maquinaId: String(r.maquinaId),
      maquinaNombre: r.maquina?.nombre ?? null,
      observaciones: r.observaciones,
      totalPiezas: r.total,
      mts3: String(r.mts3),
      entradas: r.entradas.map((e) => ({
        aserrioPaqueteId: String(e.aserrioPaqueteId),
        cantidad: e.cantidad,
        mts3: String(e.mts3),
        paquete: {
          etiqueta: e.aserrioPaquete.etiqueta,
          codigoQr: e.aserrioPaquete.codigoQr,
        },
      })),
    })
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">RE-ASERRIO — CONSUMO</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Registro de ingreso de paquetes provenientes del aserradero (código de paquete o escaneo QR). El volumen se
          estima según el producto asociado al paquete.
        </p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          <strong className="text-foreground">Impregnación / Autoclave:</strong> use este módulo (RE-ASERRIO) para
          registrar consumo asociado a impregnación; en Remanufacturas sector 2 ya no se incluye la Autoclave.
        </p>
      </header>

      <ReaserrioConsumoKPICard
        paquetesPiezasDia={kpis.paquetesPiezasDia}
        paquetesPiezasMes={kpis.paquetesPiezasMes}
        m3Dia={kpis.m3Dia}
        m3Mes={kpis.m3Mes}
      />

      <ReaserrioConsumoView machines={machineOpts} registros={regs} />
    </div>
  )
}
