'use client'

import { formatNumberChile } from '@/lib/format'
import { BarChart3, Calendar, Pencil, TreePine } from 'lucide-react'

export function RecepcionKpiCard({
  registrosDia,
  m3JasDia,
  m3JasMes,
  diametroDia,
}: {
  registrosDia: number
  m3JasDia: number
  m3JasMes: number
  diametroDia: string | null
}) {
  const cards = [
    {
      title: 'Registro del día (camiones)',
      value: String(registrosDia),
      subtitle: 'Cantidad de recepciones del día',
      icon: Calendar,
    },
    {
      title: 'M³ JAS día',
      value: formatNumberChile(m3JasDia, 1),
      subtitle: 'Metros cúbicos JAS del día',
      icon: TreePine,
    },
    {
      title: 'M³ JAS acumulado del mes',
      value: formatNumberChile(m3JasMes, 2),
      subtitle: 'Metros cúbicos JAS del mes en curso',
      icon: BarChart3,
    },
    {
      title: 'Diámetro (trozo con mayor recepción del día)',
      value: diametroDia ?? '—',
      subtitle: 'Medida del trozo más recepcionado hoy',
      icon: Pencil,
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => (
        <div
          key={c.title}
          className="relative rounded-lg border border-border bg-card px-4 py-4 pr-14 shadow-sm"
        >
          <c.icon className="absolute right-3 top-3 h-5 w-5 text-muted-foreground/80" />
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {c.title}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{c.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{c.subtitle}</p>
        </div>
      ))}
    </div>
  )
}
