import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3 } from '@/lib/formato'

interface Props {
  cantidadDia: number
  cantidadMes: number
  cantidadM3Dia: number
  cantidadM3Mes: number
}

export function ReaserrioProduccionKPICard({ cantidadDia, cantidadMes, cantidadM3Dia, cantidadM3Mes }: Props) {
  return (
    <KpiGrid>
      <KpiCard label="Piezas (día)" value={fmtEntero(cantidadDia)} />
      <KpiCard label="Piezas (mes)" tone="madera" value={fmtEntero(cantidadMes)} />
      <KpiCard label="m³ (día)" value={fmtM3(cantidadM3Dia)} />
      <KpiCard label="m³ (mes)" tone="madera" value={fmtM3(cantidadM3Mes)} />
    </KpiGrid>
  )
}
