import { formatNumberChile } from '@/lib/format'

interface Props {
  paquetesDia: number
  paquetesMes: number
  m3Dia: number
  m3Mes: number
}

export function RemanufacturaProduccionKPICard({
  paquetesDia,
  paquetesMes,
  m3Dia,
  m3Mes,
}: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">Paquetes (día)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{paquetesDia}</p>
      </div>
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">Paquetes (mes)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{paquetesMes}</p>
      </div>
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">M³ (día)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{formatNumberChile(m3Dia, 4)}</p>
      </div>
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">M³ (mes)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{formatNumberChile(m3Mes, 4)}</p>
      </div>
    </div>
  )
}
