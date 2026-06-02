import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getCamaraSecadoConsumoKPIs } from '@/lib/server/camara-secado-kpis'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import { filterMaquinasByModulo } from '@/lib/maquina-sectores'
import { CamaraConsumoKPICard } from '@/components/camara-secado/camara-consumo-kpi-card'
import { CamaraConsumoView } from './camara-consumo-view'

export default async function CamaraSecadoConsumoPage() {
  const [kpis, rows, machines] = await Promise.all([
    getCamaraSecadoConsumoKPIs(),
    prisma.camaraSecado.findMany({
      orderBy: { fechaIngreso: 'desc' },
      take: 500,
      include: { paquete: { include: { aserrioDetalle: { include: { producto: true } } } } },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
  ])

  const regs = toPlain(rows).map(
    (r: {
      id: unknown
      fechaIngreso: string | Date
      diasProgramados: number
      fechaSalidaEstimada: string | Date | null
      estado: string | null
      observaciones: string | null
      paquete: { codigoQr: string; etiqueta: string }
    }) => ({
      id: String(r.id),
      fechaIngreso:
        typeof r.fechaIngreso === 'string' ? r.fechaIngreso : (r.fechaIngreso as Date).toISOString(),
      diasProgramados: r.diasProgramados,
      fechaSalidaEstimada: r.fechaSalidaEstimada
        ? typeof r.fechaSalidaEstimada === 'string'
          ? r.fechaSalidaEstimada
          : (r.fechaSalidaEstimada as Date).toISOString()
        : null,
      estado: r.estado,
      observaciones: r.observaciones,
      mts3: String(m3DesdePaquete(r.paquete as unknown as Parameters<typeof m3DesdePaquete>[0])),
      paquete: { codigoQr: r.paquete.codigoQr, etiqueta: r.paquete.etiqueta },
    })
  )

  type MaquinaOpt = { id: string; nombre: string; sector: string | null }
  const maquinasPlain = filterMaquinasByModulo<MaquinaOpt>(
    toPlain(machines).map((m: { id: unknown; nombre: string; sector?: string | null }) => ({
      id: String(m.id),
      nombre: m.nombre,
      sector: m.sector ?? null,
    })),
    'camara-secado'
  ).map(({ id, nombre }) => ({ id, nombre }))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">CÁMARA DE SECADO — CONSUMO</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Ingreso de paquetes (aserradero) a secado: código manual o escaneo QR. Se programa la salida estimada según
          los días indicados.
        </p>
      </header>

      <CamaraConsumoKPICard
        ingresosDia={kpis.ingresosDia}
        ingresosMes={kpis.ingresosMes}
        m3Dia={kpis.m3Dia}
        m3Mes={kpis.m3Mes}
      />

      <CamaraConsumoView registros={regs} maquinas={maquinasPlain} />
    </div>
  )
}
