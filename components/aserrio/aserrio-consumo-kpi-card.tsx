'use client'

import { formatNumberChile } from '@/lib/format'

const JORNADA_HORAS = 8.5

interface AserrioConsumoKPICardProps {
  conteoTrozosDia: number
  conteoTrozosMes: number
  diametroPromedioDia: number | null
  trozosPorHora: number
}

export function AserrioConsumoKPICard({
  conteoTrozosDia,
  conteoTrozosMes,
  diametroPromedioDia,
  trozosPorHora,
}: AserrioConsumoKPICardProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">Conteo de trozos dia</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{conteoTrozosDia}</p>
      </div>

      <div className="dashboard-kpi-tile">
        <p className="dashboard-kpi-tile-label">Conteo de trozos mes</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{conteoTrozosMes}</p>
      </div>

      <div className="dashboard-kpi-tile">
        <p className="text-xs text-muted-foreground">
          Esta card muestra el diametro que mas a ingresado en aserradero
        </p>
        <p className="mt-1 dashboard-kpi-tile-label">Diámetro con más ingresos (día)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
          {diametroPromedioDia != null ? formatNumberChile(diametroPromedioDia, 1) : '—'}
        </p>
      </div>

      <div className="dashboard-kpi-tile">
        <p className="text-xs text-muted-foreground">
          Esta card calcula la cantidad de trozos que ingresan por hora Jornada de {JORNADA_HORAS} horas / dia
        </p>
        <p className="mt-1 dashboard-kpi-tile-label">Trozos / hora</p>
        <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{formatNumberChile(trozosPorHora, 1)}</p>
      </div>
    </div>
  )
}
