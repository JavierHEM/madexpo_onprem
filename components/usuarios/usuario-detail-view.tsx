import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PERMISSION_GROUPS } from '@/lib/permissions'
import { ROL_USUARIO_LABELS } from '@/lib/server/usuario-form-roles'
import { Pencil } from 'lucide-react'

export type UsuarioDetail = {
  id: string
  nombre: string
  rut: string | null
  activo: boolean
  rolNombre: string | null
  permisosVistas: string[]
}

function permisoLabel(id: string): string {
  for (const g of PERMISSION_GROUPS) {
    const it = g.items.find((i) => i.id === id)
    if (it) return it.label
  }
  return id
}

function rolDisplay(nombre: string | null): string {
  if (!nombre) return '—'
  return ROL_USUARIO_LABELS[nombre.toLowerCase()] ?? nombre
}

function permisosResumen(rolNombre: string | null, permisos: string[]) {
  const rol = rolNombre?.toLowerCase() ?? ''
  if (rol === 'admin') return 'Acceso total (incluye maestros y usuarios).'
  if (rol === 'viewer') return 'Todas las vistas operativas en solo lectura.'
  if (permisos.length === 0) return 'Sin vistas asignadas (solo inicio del panel).'
  return null
}

export function UsuarioDetailView({ usuario }: { usuario: UsuarioDetail }) {
  const resumen = permisosResumen(usuario.rolNombre, usuario.permisosVistas)
  const permisosPorGrupo = PERMISSION_GROUPS.map((g) => ({
    title: g.title,
    items: g.items.filter((it) => usuario.permisosVistas.includes(it.id)),
  })).filter((g) => g.items.length > 0)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{usuario.nombre}</h1>
          <p className="mt-1 font-mono text-sm text-muted-foreground">{usuario.rut ?? '—'}</p>
        </div>
        <Button asChild className="gap-2">
          <Link href={`/dashboard/usuarios/${usuario.id}/editar`}>
            <Pencil className="h-4 w-4" />
            Editar
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 rounded-xl border bg-card p-6 shadow-sm sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground">Rol</p>
          <p className="mt-1 font-medium">{rolDisplay(usuario.rolNombre)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground">Estado</p>
          <p className="mt-1 font-medium">{usuario.activo ? 'Activo' : 'Inactivo'}</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <h2 className="text-sm font-semibold">Permisos de vista</h2>
        {resumen ? (
          <p className="mt-2 text-sm text-muted-foreground">{resumen}</p>
        ) : (
          <div className="mt-4 space-y-4">
            {permisosPorGrupo.map((g) => (
              <div key={g.title}>
                <p className="text-xs font-semibold uppercase text-muted-foreground">{g.title}</p>
                <ul className="mt-1 list-inside list-disc text-sm">
                  {g.items.map((it) => (
                    <li key={it.id}>{permisoLabel(it.id)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
