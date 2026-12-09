import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3 } from '@/lib/formato'

interface Props {
  salidasDia: number
  salidasMes: number
  m3Dia: number
  m3Mes: number
}

export function CamaraProduccionKPICard({ salidasDia, salidasMes, m3Dia, m3Mes }: Props) {
  return (
    <KpiGrid>
      <KpiCard label="Salidas (día)" value={fmtEntero(salidasDia)} />
      <KpiCard label="Salidas (mes)" tone="madera" value={fmtEntero(salidasMes)} />
      <KpiCard label="m³ (día)" value={fmtM3(m3Dia)} />
      <KpiCard label="m³ (mes)" tone="madera" value={fmtM3(m3Mes)} />
    </KpiGrid>
  )
}
