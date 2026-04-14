import { ListPageTitle, MasterListCard } from '@/components/dashboard/list-page'
import { Package } from 'lucide-react'

function Bar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className ?? ''}`} />
}

export default function ProductosLoading() {
  return (
    <div className="space-y-6">
      <ListPageTitle title="Productos" subtitle="Catálogo para aserradero y etiquetas" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Bar className="h-10 w-full sm:w-72" />
        <Bar className="h-10 w-full sm:w-40" />
      </div>
      <MasterListCard title="Listado de productos" icon={Package}>
        <div className="space-y-2 px-6 pb-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <Bar key={i} className="h-10 w-full" />
          ))}
        </div>
      </MasterListCard>
    </div>
  )
}
