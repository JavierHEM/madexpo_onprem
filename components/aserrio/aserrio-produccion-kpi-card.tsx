'use client'

import { formatNumberChile } from '@/lib/format'
import { BarChart3, Package } from 'lucide-react'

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
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-lg border border-border bg-card px-4 py-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Cantidad día
        </p>
        <p className="mt-2 flex items-center gap-2 text-2xl font-bold text-foreground">
          <Package className="h-6 w-6 text-primary" />
          {cantidadDia}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{formatNumberChile(cantidadM3Dia, 1)} m³</p>
      </div>

      <div className="rounded-lg border border-border bg-card px-4 py-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Cantidad mes
        </p>
        <p className="mt-2 flex items-center gap-2 text-2xl font-bold text-foreground">
          <BarChart3 className="h-6 w-6 text-primary" />
          {cantidadMes}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{formatNumberChile(cantidadM3Mes, 1)} m³</p>
      </div>
    </div>
  )
}
