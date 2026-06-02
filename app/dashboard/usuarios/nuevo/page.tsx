import Link from 'next/link'
import { UsuarioEditForm } from '@/components/usuarios/usuario-edit-form'
import { getUsuarioFormRoles } from '@/lib/server/usuario-form-roles'

export default async function UsuarioNuevoPage() {
  const roles = await getUsuarioFormRoles()

  return (
    <div className="space-y-6">
      <p>
        <Link href="/dashboard/usuarios" className="text-sm text-primary hover:underline">
          ← Usuarios
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Nuevo usuario</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acceso por RUT y contraseña. Asigne rol y permisos de vista según corresponda.
        </p>
      </div>

      <UsuarioEditForm
        mode="create"
        roles={roles}
      />
    </div>
  )
}
