'use client'

import { BarChart3, Package } from 'lucide-react'
import { KpiCard, KpiGrid } from '@/components/app'
import { fmtEntero, fmtM3 } from '@/lib/formato'

interface AserrioProduccionKPICardProps {
  cantidadDia: number
  cantidadMes: number
  cantidadM3Dia: number
  cantidadM3Mes: number
}

export function AserrioProduccionKPICard({
  cantidadDia,
  cantidadMes,
  cantidadM3Dia,
  cantidadM3Mes,
}: AserrioProduccionKPICardProps) {
  return (
    <KpiGrid cols={2}>
      <KpiCard label="Cantidad día" value={fmtEntero(cantidadDia)} hint={`${fmtM3(cantidadM3Dia)} m³`} icon={Package} />
      <KpiCard
        label="Cantidad mes" tone="madera"
        value={fmtEntero(cantidadMes)}
        hint={`${fmtM3(cantidadM3Mes)} m³`}
        icon={BarChart3}
      />
    </KpiGrid>
  )
}
