import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getRemanufacturaProduccionKPIs } from '@/lib/server/remanufactura-kpis'
import { whereRemanufacturaProduccionSector } from '@/lib/server/remanufactura-queries'
import { mapRemanufacturaProduccionRows } from '@/lib/remanufactura-map-rows'
import {
  filterMaquinasByRemanufacturaSector,
  REMANUFACTURA_SECTOR1_DESC,
  REMANUFACTURA_SECTOR2_DESC,
} from '@/lib/remanufactura-sectors'
import { RemanufacturaProduccionKPICard } from '@/components/remanufactura/remanufactura-produccion-kpi-card'
import { RemanufacturaSectorProduccionView } from '@/app/dashboard/remanufacturas/_components/remanufactura-sector-produccion-view'

export default async function RemanufacturaSectorProduccionPage({
  params,
}: {
  params: { sector: string }
}) {
  const sn = Number(params.sector)
  if (sn !== 1 && sn !== 2) notFound()
  const sector = sn as 1 | 2

  const [kpis, machinesRaw, productosRaw, produccionesRaw] = await Promise.all([
    getRemanufacturaProduccionKPIs(sector),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.producto.findMany({
      orderBy: { nombre: 'asc' },
      include: { subcategoria: true },
    }),
    prisma.remanufactura.findMany({
      where: whereRemanufacturaProduccionSector(sector),
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        maquina: true,
        detalles: { include: { producto: true } },
        paquetes: true,
      },
    }),
  ])

  const machineOpts = filterMaquinasByRemanufacturaSector(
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

  const productoOpts = toPlain(productosRaw).map(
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

  const pRows = mapRemanufacturaProduccionRows(
    toPlain(produccionesRaw) as Parameters<typeof mapRemanufacturaProduccionRows>[0]
  )

  const title = sector === 1 ? 'Sector 1 — Producción' : 'Sector 2 — Producción'
  const desc = sector === 1 ? REMANUFACTURA_SECTOR1_DESC : REMANUFACTURA_SECTOR2_DESC
  const listPath = `/dashboard/remanufacturas/sector/${sector}/produccion`
  const machineHint =
    machineOpts.length === 0
      ? sector === 1
        ? 'No hay máquinas que coincidan con el listado del sector 1. Revise Maestros → Máquinas.'
        : 'No hay máquinas que coincidan con el listado del sector 2. Revise Maestros → Máquinas.'
      : null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          REMANUFACTURAS — {title.toUpperCase()}
        </h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{desc}</p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Los paquetes RM- pueden seguir a otros QR previos (aserradero, RE-, etc.). Si se emite un nuevo código de
          producción para el mismo paquete físico, el QR anterior debe quedar inhabilitado en sistema, sin importar el
          sector que lo hubiera generado.
        </p>
        {machineHint && (
          <p className="mt-2 max-w-3xl rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground">
            {machineHint}
          </p>
        )}
      </header>

      <RemanufacturaProduccionKPICard
        paquetesDia={kpis.paquetesDia}
        paquetesMes={kpis.paquetesMes}
        m3Dia={kpis.m3Dia}
        m3Mes={kpis.m3Mes}
      />

      <RemanufacturaSectorProduccionView
        sector={sector}
        producciones={pRows}
        machines={machineOpts}
        productos={productoOpts}
        listPath={listPath}
      />
    </div>
  )
}
