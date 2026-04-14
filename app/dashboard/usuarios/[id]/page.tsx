import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getUsuarioForEdit } from '@/lib/server/usuario-admin-read'
import { UsuarioEditForm } from '@/components/usuarios/usuario-edit-form'

export default async function UsuarioEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [usuario, roles] = await Promise.all([
    getUsuarioForEdit(id),
    prisma.rol.findMany({
      where: { activo: true },
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true },
    }),
  ])

  if (!usuario) notFound()

  return (
    <div className="space-y-6">
      <p>
        <Link href="/dashboard/usuarios" className="text-sm text-primary hover:underline">
          ← Usuarios
        </Link>
      </p>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Editar usuario</h1>
        <p className="mt-1 text-sm text-muted-foreground">RUT: {usuario.rut ?? '—'}</p>
      </div>

      <UsuarioEditForm
        usuario={{
          ...usuario,
          rolId: usuario.rolId != null ? usuario.rolId.toString() : null,
        }}
        roles={roles.map((r) => ({ id: r.id.toString(), nombre: r.nombre }))}
      />
    </div>
  )
}
