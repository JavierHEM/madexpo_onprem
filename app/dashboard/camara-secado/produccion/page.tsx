import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getCamaraSecadoProduccionKPIs } from '@/lib/server/camara-secado-kpis'
import { m3DesdePaquete } from '@/lib/server/paquete-m3'
import { CamaraProduccionKPICard } from '@/components/camara-secado/camara-produccion-kpi-card'
import { CamaraProduccionView } from './camara-produccion-view'

export default async function CamaraSecadoProduccionPage() {
  const [kpis, rows] = await Promise.all([
    getCamaraSecadoProduccionKPIs(),
    prisma.camaraSecado.findMany({
      where: { estado: 'en_proceso' },
      orderBy: { fechaIngreso: 'asc' },
      take: 500,
      include: { paquete: { include: { aserrioDetalle: { include: { producto: true } } } } },
    }),
  ])

  const enProceso = toPlain(rows).map(
    (r: {
      id: unknown
      fechaIngreso: string | Date
      diasProgramados: number
      fechaSalidaEstimada: string | Date | null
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
      mts3: String(m3DesdePaquete(r.paquete as unknown as Parameters<typeof m3DesdePaquete>[0])),
      paquete: { codigoQr: r.paquete.codigoQr, etiqueta: r.paquete.etiqueta },
    })
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">CÁMARA DE SECADO — PRODUCCIÓN</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Registro de salida real del secado: al confirmar, se cierra el ciclo y se calculan los días reales.
        </p>
      </header>

      <CamaraProduccionKPICard
        salidasDia={kpis.salidasDia}
        salidasMes={kpis.salidasMes}
        m3Dia={kpis.m3Dia}
        m3Mes={kpis.m3Mes}
      />

      <CamaraProduccionView enProceso={enProceso} />
    </div>
  )
}
