import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3 } from '@/lib/formato'

interface Props {
  paquetesPiezasDia: number
  paquetesPiezasMes: number
  m3Dia: number
  m3Mes: number
}

export function ReaserrioConsumoKPICard({ paquetesPiezasDia, paquetesPiezasMes, m3Dia, m3Mes }: Props) {
  return (
    <KpiGrid>
      <KpiCard label="Piezas (día)" value={fmtEntero(paquetesPiezasDia)} />
      <KpiCard label="Piezas (mes)" tone="madera" value={fmtEntero(paquetesPiezasMes)} />
      <KpiCard label="m³ (día)" value={fmtM3(m3Dia)} />
      <KpiCard label="m³ (mes)" tone="madera" value={fmtM3(m3Mes)} />
    </KpiGrid>
  )
}
