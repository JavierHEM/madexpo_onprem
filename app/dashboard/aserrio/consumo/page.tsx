import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getAserrioConsumoKPIs } from '@/lib/server/aserrio-kpis'
import { AserrioConsumoKPICard } from '@/components/aserrio/aserrio-consumo-kpi-card'
import { filterMaquinasByModulo } from '@/lib/maquina-sectores'
import { AserrioConsumoView } from './aserrio-consumo-view'

export default async function AserrioConsumoPage() {
  const [kpis, trozos, registros, maquinas] = await Promise.all([
    getAserrioConsumoKPIs(),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
    prisma.aserrio.findMany({
      where: { tipoRegistro: 'consumo' },
      orderBy: { fecha: 'desc' },
      take: 500,
      include: { entradas: { include: { trozo: true } } },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
  ])

  const trozosPlain = toPlain(trozos).map((t: { id: unknown; medida: string; mts3: unknown }) => ({
    id: String(t.id),
    medida: t.medida,
    mts3: String(t.mts3),
  }))

  const regs = toPlain(registros).map(
    (r: {
      id: unknown
      fecha: string | Date
      total: number
      mts3: unknown
      entradas: {
        trozoId: unknown
        cantidad: number
        mts3: unknown
        trozo: { medida: string }
      }[]
    }) => ({
      id: String(r.id),
      fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
      total: r.total,
      mts3: String(r.mts3),
      entradas: r.entradas.map((e) => ({
        trozoId: String(e.trozoId),
        cantidad: e.cantidad,
        mts3: String(e.mts3),
        trozo: { medida: e.trozo.medida },
      })),
    })
  )

  type MaquinaOpt = { id: string; nombre: string; sector: string | null }
  const maquinasPlain = filterMaquinasByModulo<MaquinaOpt>(
    toPlain(maquinas).map((m: { id: unknown; nombre: string; sector?: string | null }) => ({
      id: String(m.id),
      nombre: m.nombre,
      sector: m.sector ?? null,
    })),
    'aserradero'
  ).map(({ id, nombre }) => ({ id, nombre }))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">ASERRADERO - CONSUMO</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Proceso 1: solo registrar la entrada de trozos que vienen del sector descortezado. Aquí no se transforma
          producto y se trabaja en volumen M³ JAS.
        </p>
      </header>

      <AserrioConsumoKPICard
        conteoTrozosDia={kpis.consumoTrozosDia}
        conteoTrozosMes={kpis.consumoTrozosMes}
        diametroPromedioDia={kpis.diametroPromedioDia}
        trozosPorHora={kpis.trozosPorHora}
      />

      <AserrioConsumoView trozos={trozosPlain} registros={regs} maquinas={maquinasPlain} />
    </div>
  )
}
