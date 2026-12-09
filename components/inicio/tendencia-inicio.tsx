'use client'

import { TendenciaChart, type SerieTendencia } from '@/components/app/tendencia-chart'
import { fmtM3, fmtM3Jas } from '@/lib/formato'
import type { PuntoTendencia } from '@/lib/server/dashboard-indicadores'

const SERIES: [SerieTendencia, SerieTendencia] = [
  { key: 'recepcion', nombre: 'Recepción', unidad: 'm³ JAS', color: 'bg-serie-1', fmt: fmtM3Jas },
  { key: 'produccion', nombre: 'Producción aserradero', unidad: 'm³', color: 'bg-serie-2', fmt: fmtM3 },
]

export function TendenciaInicio({ datos }: { datos: PuntoTendencia[] }) {
  return (
    <TendenciaChart
      title={`Últimos ${datos.length} días`}
      description="Trozo que entra vs. madera que sale del aserradero."
      datos={datos}
      series={SERIES}
      valor={(d, k) => (k === 'recepcion' ? d.recepcion : d.produccion)}
    />
  )
}
