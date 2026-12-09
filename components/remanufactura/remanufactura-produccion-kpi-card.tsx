import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3 } from '@/lib/formato'

interface Props {
  paquetesDia: number
  paquetesMes: number
  m3Dia: number
  m3Mes: number
}

export function RemanufacturaProduccionKPICard({ paquetesDia, paquetesMes, m3Dia, m3Mes }: Props) {
  return (
    <KpiGrid>
      <KpiCard label="Paquetes (día)" value={fmtEntero(paquetesDia)} />
      <KpiCard label="Paquetes (mes)" tone="madera" value={fmtEntero(paquetesMes)} />
      <KpiCard label="m³ (día)" value={fmtM3(m3Dia)} />
      <KpiCard label="m³ (mes)" tone="madera" value={fmtM3(m3Mes)} />
    </KpiGrid>
  )
}
