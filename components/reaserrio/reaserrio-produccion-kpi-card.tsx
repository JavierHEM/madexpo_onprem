import { formatNumberChile } from '@/lib/format'

interface Props {
  cantidadDia: number
  cantidadMes: number
  cantidadM3Dia: number
  cantidadM3Mes: number
}

export function ReaserrioProduccionKPICard({
  cantidadDia,
  cantidadMes,
  cantidadM3Dia,
  cantidadM3Mes,
}: Props) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">Piezas (día)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{cantidadDia}</p>
      </div>
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">Piezas (mes)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{cantidadMes}</p>
      </div>
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">M³ (día)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{formatNumberChile(cantidadM3Dia, 4)}</p>
      </div>
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">M³ (mes)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{formatNumberChile(cantidadM3Mes, 4)}</p>
      </div>
    </div>
  )
}
