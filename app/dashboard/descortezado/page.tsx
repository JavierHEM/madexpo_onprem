import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getDescortezadoKPIs } from '@/lib/server/descortezado-kpis'
import { DescortezadoKpiCard } from '@/components/descortezado/descortezado-kpi-card'
import { filterMaquinasByModulo } from '@/lib/maquina-sectores'
import { DescortezadoClient } from './descortezado-client'
import type { DescortezadoProductionRow } from '@/components/descortezado/types'

export default async function DescortezadoPage() {
  const [kpis, rows, machines, trozos] = await Promise.all([
    getDescortezadoKPIs(),
    prisma.descortezado.findMany({
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        maquina: true,
        detalles: { include: { trozo: true } },
      },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
  ])

  const plain = toPlain(rows) as {
    id: string
    fecha: string
    maquinaId: string | null
    total: number
    mts3: string
    m3RechazoOtros: string
    maquina: { nombre: string } | null
    detalles: {
      trozoId: string | null
      cantidad: number
      cantidadRechazo: number
      mts3: string
      mts3Rechazo: string
      trozo: { medida: string; nombre: string; mts3: string } | null
    }[]
  }[]

  const production: DescortezadoProductionRow[] = plain.map((r) => ({
    id: String(r.id),
    fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    total: r.total,
    mts3: String(r.mts3),
    m3RechazoManual: String(r.m3RechazoOtros ?? '0'),
    maquina: r.maquina,
    detalles: r.detalles
      .filter((d) => d.trozoId != null)
      .map((d) => ({
        trozoId: String(d.trozoId),
        cantidad: d.cantidad,
        cantidadRechazo: d.cantidadRechazo,
        mts3: String(d.mts3),
        mts3Rechazo: String(d.mts3Rechazo),
        trozo: d.trozo
          ? {
              medida: d.trozo.medida,
              nombre: d.trozo.nombre,
              mts3: String(d.trozo.mts3),
            }
          : null,
      })),
  }))

  type MachineOpt = { id: string; nombre: string; sector: string | null; codigo: string | null }
  const allMachines = toPlain(machines).map(
    (m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
      id: String(m.id),
      nombre: m.nombre,
      sector: m.sector ?? null,
      codigo: m.codigo ?? null,
    })
  )
  const machineOpts = filterMaquinasByModulo<MachineOpt>(allMachines, 'descortezado')
  const trozoOpts = toPlain(trozos).map(
    (t: { id: string; nombre: string; medida: string; mts3: string }) => ({
      id: String(t.id),
      nombre: t.nombre,
      medida: t.medida,
      mts3: String(t.mts3),
    })
  )

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Producción Descortezado</h1>
        <p className="mt-1 text-muted-foreground">Registro de trozos descortezados por medida.</p>
      </header>

      <DescortezadoKpiCard
        cantidadDia={kpis.cantidadDia}
        cantidadM3Dia={kpis.cantidadM3Dia}
        cantidadMes={kpis.cantidadMes}
        cantidadM3Mes={kpis.cantidadM3Mes}
        rechazoM3Dia={kpis.rechazoM3Dia}
        rechazoM3Mes={kpis.rechazoM3Mes}
        medidaTrozoMayorRecepcionDia={kpis.medidaTrozoMayorRecepcionDia}
      />

      <DescortezadoClient
        production={production}
        machines={machineOpts}
        allMachines={allMachines}
        trozos={trozoOpts}
      />
    </div>
  )
}
