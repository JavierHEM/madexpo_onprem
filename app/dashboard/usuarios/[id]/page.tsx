import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getUsuarioForView } from '@/lib/server/usuario-admin-read'
import { UsuarioDetailView } from '@/components/usuarios/usuario-detail-view'
import { UsuariosListActions } from '@/components/usuarios/usuarios-list-actions'

export default async function UsuarioVerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await getUsuarioForView(id)
  if (!usuario) notFound()

  return (
    <div className="space-y-6">
      <p>
        <Link href="/dashboard/usuarios" className="text-sm text-primary hover:underline">
          ← Usuarios
        </Link>
      </p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <UsuariosListActions
          usuario={{ id: usuario.id, nombre: usuario.nombre, activo: usuario.activo }}
        />
      </div>

      <UsuarioDetailView usuario={usuario} />
    </div>
  )
}
