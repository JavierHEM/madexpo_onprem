import Link from 'next/link'
import { listUsuariosForAdmin } from '@/lib/server/usuario-admin-read'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export default async function UsuariosListPage() {
  const usuarios = await listUsuariosForAdmin()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Usuarios y permisos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Solo administradores. Asigne vistas operativas por usuario; el rol <strong>admin</strong> tiene
          acceso total (incluido maestros).
        </p>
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
              <TableHead />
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
                const isAdmin = u.rolNombre?.toLowerCase() === 'admin'
                const nPerm = u.permisosVistas?.length ?? 0
                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.nombre}</TableCell>
                    <TableCell className="font-mono text-sm">{u.rut ?? '—'}</TableCell>
                    <TableCell>{u.rolNombre ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {isAdmin ? '— (acceso total)' : `${nPerm} vista(s)`}
                    </TableCell>
                    <TableCell>{u.activo ? 'Activo' : 'Inactivo'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/dashboard/usuarios/${u.id}`}>Editar</Link>
                      </Button>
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
