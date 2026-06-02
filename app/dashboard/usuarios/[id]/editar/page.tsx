import Link from 'next/link'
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
      <p>
        <Link href="/dashboard/usuarios" className="text-sm text-primary hover:underline">
          ← Usuarios
        </Link>
        <span className="mx-2 text-muted-foreground">/</span>
        <Link href={`/dashboard/usuarios/${id}`} className="text-sm text-primary hover:underline">
          Ver usuario
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Editar usuario</h1>
        <p className="mt-1 text-sm text-muted-foreground">RUT: {usuario.rut ?? '—'}</p>
      </div>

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
