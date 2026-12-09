import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3 } from '@/lib/formato'

interface Props {
  ingresosDia: number
  ingresosMes: number
  m3Dia: number
  m3Mes: number
}

export function CamaraConsumoKPICard({ ingresosDia, ingresosMes, m3Dia, m3Mes }: Props) {
  return (
    <KpiGrid>
      <KpiCard label="Ingresos (día)" value={fmtEntero(ingresosDia)} />
      <KpiCard label="Ingresos (mes)" tone="madera" value={fmtEntero(ingresosMes)} />
      <KpiCard label="m³ (día)" value={fmtM3(m3Dia)} />
      <KpiCard label="m³ (mes)" tone="madera" value={fmtM3(m3Mes)} />
    </KpiGrid>
  )
}
