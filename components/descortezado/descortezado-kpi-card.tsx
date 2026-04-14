'use client'

import { formatNumberChile } from '@/lib/format'
import { AlertTriangle, BarChart3, Calendar, Ruler } from 'lucide-react'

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
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="relative rounded-lg border border-border bg-card px-4 py-4 pr-12 shadow-sm">
        <Calendar className="absolute right-3 top-3 h-5 w-5 text-primary/90" />
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">M³ JAS día</p>
        <p className="mt-2 text-2xl font-bold tabular-nums">{formatNumberChile(cantidadM3Dia)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{cantidadDia} registros hoy</p>
      </div>
      <div className="relative rounded-lg border border-border bg-card px-4 py-4 pr-12 shadow-sm">
        <BarChart3 className="absolute right-3 top-3 h-5 w-5 text-primary/90" />
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          M³ JAS acumulado del mes
        </p>
        <p className="mt-2 text-2xl font-bold tabular-nums">{formatNumberChile(cantidadM3Mes)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{cantidadMes} registros en el mes</p>
      </div>
      <div className="relative rounded-lg border border-border bg-card px-4 py-4 pr-12 shadow-sm">
        <Ruler className="absolute right-3 top-3 h-5 w-5 text-primary/90" />
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Diámetro (trozo con mayor recepción del día)
        </p>
        <p className="mt-2 text-2xl font-bold tabular-nums">{medidaFmt}</p>
        <p className="mt-1 text-xs text-muted-foreground">Medida del trozo más procesado hoy</p>
      </div>
      <div className="relative rounded-lg border border-border bg-card px-4 py-4 pr-12 shadow-sm">
        <AlertTriangle className="absolute right-3 top-3 h-5 w-5 text-primary/90" />
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rechazo (M³ JAS)</p>
        <p className="mt-2 text-2xl font-bold tabular-nums">{formatNumberChile(rechazoM3Dia)}</p>
        <p className="mt-1 text-xs text-muted-foreground">Hoy (curvatura / sobre diámetro / otros)</p>
        <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
          Mes: {formatNumberChile(rechazoM3Mes)}
        </p>
      </div>
    </div>
  )
}
