import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getRemanufacturaConsumoKPIs } from '@/lib/server/remanufactura-kpis'
import { whereRemanufacturaConsumoSector } from '@/lib/server/remanufactura-queries'
import { mapRemanufacturaConsumoRows } from '@/lib/remanufactura-map-rows'
import {
  filterMaquinasForRemanufactura,
  remanufacturaMachineEmptyHint,
  REMANUFACTURA_SECTOR1_DESC,
  REMANUFACTURA_SECTOR2_DESC,
} from '@/lib/remanufactura-sectors'
import { RemanufacturaConsumoKPICard } from '@/components/remanufactura/remanufactura-consumo-kpi-card'
import { RemanufacturaSectorConsumoView } from '@/app/dashboard/remanufacturas/_components/remanufactura-sector-consumo-view'

export default async function RemanufacturaSectorConsumoPage({
  params,
}: {
  params: { sector: string }
}) {
  const sn = Number(params.sector)
  if (sn !== 1 && sn !== 2) notFound()
  const sector = sn as 1 | 2

  const [kpis, machinesRaw, registrosRaw] = await Promise.all([
    getRemanufacturaConsumoKPIs(sector),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.remanufactura.findMany({
      where: whereRemanufacturaConsumoSector(sector),
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        maquina: true,
        entradas: { include: { aserrioPaquete: true } },
        detalles: { include: { producto: true } },
      },
    }),
  ])

  const machineOpts = filterMaquinasForRemanufactura(
    toPlain(machinesRaw).map(
      (m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
        id: String(m.id),
        nombre: m.nombre,
        sector: m.sector ?? null,
        codigo: m.codigo ?? null,
      })
    ),
    sector
  )

  const regs = mapRemanufacturaConsumoRows(
    toPlain(registrosRaw) as Parameters<typeof mapRemanufacturaConsumoRows>[0]
  )

  const title = sector === 1 ? 'Sector 1 — Consumo' : 'Sector 2 — Consumo'
  const desc = sector === 1 ? REMANUFACTURA_SECTOR1_DESC : REMANUFACTURA_SECTOR2_DESC
  const listPath = `/dashboard/remanufacturas/sector/${sector}/consumo`
  const machineHint = machineOpts.length === 0 ? remanufacturaMachineEmptyHint(sector) : null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          REMANUFACTURAS — {title.toUpperCase()}
        </h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{desc}</p>
        {machineHint && (
          <p className="mt-2 max-w-3xl rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground">
            {machineHint}
          </p>
        )}
      </header>

      <RemanufacturaConsumoKPICard
        paquetesDia={kpis.paquetesDia}
        paquetesMes={kpis.paquetesMes}
        m3Dia={kpis.m3Dia}
        m3Mes={kpis.m3Mes}
      />

      <RemanufacturaSectorConsumoView
        sector={sector}
        machines={machineOpts}
        registros={regs}
        listPath={listPath}
      />
    </div>
  )
}
