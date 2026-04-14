import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type KpiScorecardItem = {
  label: string
  value: string
  hint?: string
  variant?: 'default' | 'primary' | 'muted'
}

export function KpiScorecardStrip({ items, className }: { items: KpiScorecardItem[]; className?: string }) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
        className
      )}
    >
      {items.map((item) => (
        <Card
          key={item.label}
          className={cn(
            'border shadow-sm',
            item.variant === 'primary' && 'border-primary/25 bg-primary/5',
            item.variant === 'muted' && 'bg-muted/30'
          )}
        >
          <CardHeader className="p-4 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {item.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-2xl font-bold tabular-nums tracking-tight">{item.value}</p>
            {item.hint ? <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p> : null}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
