'use client'

import { AlertTriangle, BarChart3, Calendar, Ruler } from 'lucide-react'
import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3Jas } from '@/lib/formato'

export function DescortezadoKpiCard({
  cantidadDia,
  cantidadM3Dia,
  cantidadMes,
  cantidadM3Mes,
  rechazoM3Dia,
  rechazoM3Mes,
  medidaTrozoMayorRecepcionDia,
}: {
  cantidadDia: number
  cantidadM3Dia: number
  cantidadMes: number
  cantidadM3Mes: number
  rechazoM3Dia: number
  rechazoM3Mes: number
  medidaTrozoMayorRecepcionDia: string | null
}) {
  const medidaFmt =
    medidaTrozoMayorRecepcionDia != null && medidaTrozoMayorRecepcionDia !== ''
      ? medidaTrozoMayorRecepcionDia.includes('"')
        ? medidaTrozoMayorRecepcionDia
        : `${medidaTrozoMayorRecepcionDia}"`
      : '—'

  return (
    <KpiGrid>
      <KpiCard
        label="m³ JAS día"
        value={fmtM3Jas(cantidadM3Dia)}
        hint={`${fmtEntero(cantidadDia)} registros hoy`}
        icon={Calendar}
      />
      <KpiCard
        label="m³ JAS acumulado del mes" tone="madera"
        value={fmtM3Jas(cantidadM3Mes)}
        hint={`${fmtEntero(cantidadMes)} registros en el mes`}
        icon={BarChart3}
      />
      <KpiCard
        label="Diámetro (trozo con mayor recepción del día)"
        value={medidaFmt}
        hint="Medida del trozo más procesado hoy"
        icon={Ruler}
      />
      <KpiCard
        label="Rechazo (m³ JAS)"
        value={fmtM3Jas(rechazoM3Dia)}
        hint={`Hoy (curvatura / sobre diámetro / otros). Mes: ${fmtM3Jas(rechazoM3Mes)}`}
        icon={AlertTriangle}
      />
    </KpiGrid>
  )
}
