'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ArrowLeft, ClipboardList, Package } from 'lucide-react'
import { cn } from '@/lib/utils'

export type SectorHome = {
  id: string
  nombre: string
  subsectores: { id: string; nombre: string }[]
}

export function InventarioHomeClient({
  sectors,
  canEdit,
}: {
  sectors: SectorHome[]
  canEdit: boolean
}) {
  const [sectorId, setSectorId] = useState<string | null>(null)

  const sector = sectorId ? sectors.find((s) => s.id === sectorId) : null

  if (sectors.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-muted/20 p-10 text-center">
        <p className="text-muted-foreground">
          No hay sectores de inventario activos. Un administrador debe crearlos en{' '}
          <Link href="/dashboard/inventario/sectores" className="font-medium text-primary underline underline-offset-2">
            Maestros → Inventario — sectores
          </Link>
          .
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {!sectorId ? (
        <>
          <p className="text-sm text-muted-foreground">
            {canEdit
              ? (
                  <>
                    Elija el <strong className="text-foreground">sector</strong> donde se realiza la toma.
                  </>
                )
              : (
                  <>
                    Vista de sectores configurados. La toma de inventario requiere permiso de edición.
                  </>
                )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sectors.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setSectorId(s.id)}
                className={cn(
                  'flex min-h-[100px] flex-col items-start justify-center rounded-xl border-2 border-border bg-card p-5 text-left shadow-sm transition-colors',
                  'hover:border-primary/50 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                )}
              >
                <ClipboardList className="mb-2 h-6 w-6 text-primary" />
                <span className="text-lg font-semibold leading-tight">{s.nombre}</span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {s.subsectores.length === 1
                    ? '1 subsector'
                    : `${s.subsectores.length} subsectores`}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : canEdit ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" className="-ml-2 gap-1" onClick={() => setSectorId(null)}>
              <ArrowLeft className="h-4 w-4" />
              Sectores
            </Button>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">{sector?.nombre}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Seleccione el <strong className="text-foreground">subsector</strong> para iniciar el registro.
            </p>
          </div>
          {sector && sector.subsectores.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Este sector no tiene subsectores activos. Configúrelos en el maestro de sectores.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sector?.subsectores.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/dashboard/inventario/toma/${sector.id}/${sub.id}`}
                  className={cn(
                    'flex min-h-[100px] flex-col items-start justify-center rounded-xl border-2 border-border bg-card p-5 shadow-sm transition-colors',
                    'hover:border-primary/50 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                  )}
                >
                  <Package className="mb-2 h-6 w-6 text-primary" />
                  <span className="text-lg font-semibold leading-tight">{sub.nombre}</span>
                  <span className="mt-2 text-sm font-medium text-primary">Iniciar toma →</span>
                </Link>
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
