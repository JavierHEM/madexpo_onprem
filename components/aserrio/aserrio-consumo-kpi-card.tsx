'use client'

import { Clock, Ruler, Calendar, CalendarDays } from 'lucide-react'
import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtNumero } from '@/lib/formato'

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
    <KpiGrid>
      <KpiCard label="Conteo de trozos día" value={fmtEntero(conteoTrozosDia)} icon={Calendar} />
      <KpiCard label="Conteo de trozos mes" tone="madera" value={fmtEntero(conteoTrozosMes)} icon={CalendarDays} />
      <KpiCard
        label="Diámetro con más ingresos (día)"
        value={diametroPromedioDia != null ? fmtNumero(diametroPromedioDia, 1) : '—'}
        hint="Diámetro que más ha ingresado en aserradero"
        icon={Ruler}
      />
      <KpiCard
        label="Trozos / hora"
        value={fmtNumero(trozosPorHora, 1)}
        hint={`Trozos que ingresan por hora (jornada de ${fmtNumero(JORNADA_HORAS, 1)} horas)`}
        icon={Clock}
      />
    </KpiGrid>
  )
}
