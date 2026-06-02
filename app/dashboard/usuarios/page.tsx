import Link from 'next/link'
import { Plus } from 'lucide-react'
import { listUsuariosForAdmin } from '@/lib/server/usuario-admin-read'
import { ROL_USUARIO_LABELS } from '@/lib/server/usuario-form-roles'
import { UsuariosListActions } from '@/components/usuarios/usuarios-list-actions'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

function rolLabel(nombre: string | null): string {
  if (!nombre) return '—'
  return ROL_USUARIO_LABELS[nombre.toLowerCase()] ?? nombre
}

export default async function UsuariosListPage() {
  const usuarios = await listUsuariosForAdmin()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Usuarios y permisos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Solo el rol <strong>administrador</strong> puede gestionar usuarios. Asigne rol y permisos de vista
            según corresponda.
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/dashboard/usuarios/nuevo">
            <Plus className="h-4 w-4" />
            Nuevo usuario
          </Link>
        </Button>
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>RUT</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Permisos</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  No hay usuarios.
                </TableCell>
              </TableRow>
            ) : (
              usuarios.map((u) => {
                const rol = u.rolNombre?.toLowerCase() ?? ''
                const isAdmin = rol === 'admin'
                const isViewer = rol === 'viewer'
                const nPerm = u.permisosVistas?.length ?? 0
                return (
                  <TableRow key={u.id} className={!u.activo ? 'opacity-60' : undefined}>
                    <TableCell className="font-medium">{u.nombre}</TableCell>
                    <TableCell className="font-mono text-sm">{u.rut ?? '—'}</TableCell>
                    <TableCell>{rolLabel(u.rolNombre)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {isAdmin
                        ? '— (acceso total)'
                        : isViewer
                          ? '— (solo lectura)'
                          : `${nPerm} vista(s)`}
                    </TableCell>
                    <TableCell>
                      <span
                        className={
                          u.activo
                            ? 'text-foreground'
                            : 'font-medium text-muted-foreground'
                        }
                      >
                        {u.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <UsuariosListActions
                        usuario={{ id: u.id, nombre: u.nombre, activo: u.activo }}
                      />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
