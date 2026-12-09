import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/app'
import { getUsuarioForView } from '@/lib/server/usuario-admin-read'
import { UsuarioDetailView } from '@/components/usuarios/usuario-detail-view'
import { UsuariosListActions } from '@/components/usuarios/usuarios-list-actions'

export default async function UsuarioVerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await getUsuarioForView(id)
  if (!usuario) notFound()

  return (
    <div className="space-y-6">
      <PageHeader
        title={usuario.nombre}
        description={usuario.rut ?? '—'}
        back={{ href: '/dashboard/usuarios', label: 'Volver a usuarios' }}
        actions={
          <UsuariosListActions
            usuario={{ id: usuario.id, nombre: usuario.nombre, activo: usuario.activo }}
          />
        }
      />

      <UsuarioDetailView usuario={usuario} />
    </div>
  )
}
