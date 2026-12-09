import { PageHeader } from '@/components/app'
import { UsuarioEditForm } from '@/components/usuarios/usuario-edit-form'
import { getUsuarioFormRoles } from '@/lib/server/usuario-form-roles'

export default async function UsuarioNuevoPage() {
  const roles = await getUsuarioFormRoles()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nuevo usuario"
        description="Acceso por RUT y contraseña. Asigne rol y permisos de vista según corresponda."
        back={{ href: '/dashboard/usuarios', label: 'Volver a usuarios' }}
      />

      <UsuarioEditForm
        mode="create"
        roles={roles}
      />
    </div>
  )
}
