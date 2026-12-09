import { PageHeader } from '@/components/app'
import { notFound } from 'next/navigation'
import { getUsuarioForEdit } from '@/lib/server/usuario-admin-read'
import { getUsuarioFormRoles } from '@/lib/server/usuario-form-roles'
import { UsuarioEditForm } from '@/components/usuarios/usuario-edit-form'

export default async function UsuarioEditarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await getUsuarioForEdit(id)
  if (!usuario) notFound()
  const roles = await getUsuarioFormRoles({ includeRolId: usuario.rolId })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editar usuario"
        description={`RUT: ${usuario.rut ?? '—'}`}
        back={{ href: `/dashboard/usuarios/${id}`, label: 'Volver al usuario' }}
      />

      <UsuarioEditForm
        mode="edit"
        usuario={{
          ...usuario,
          rolId: usuario.rolId,
        }}
        roles={roles}
      />
    </div>
  )
}
