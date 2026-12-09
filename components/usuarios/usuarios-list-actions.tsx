'use client'

import { useSession } from 'next-auth/react'
import { RowActions } from '@/components/app'
import { Button } from '@/components/ui/button'
import { setUsuarioActivoAdmin } from '@/lib/actions/usuarios'
import { useConfirmAction } from '@/hooks/use-delete-record'
import { UserX, UserCheck } from 'lucide-react'

type Row = {
  id: string
  nombre: string
  activo: boolean
}

export function UsuariosListActions({ usuario }: { usuario: Row }) {
  const { data: session } = useSession()
  const confirmAction = useConfirmAction()
  const isSelf = session?.user?.id === usuario.id
  const base = `/dashboard/usuarios/${usuario.id}`

  async function toggleActivo() {
    const deshabilitar = usuario.activo
    await confirmAction({
      title: deshabilitar ? 'Deshabilitar usuario' : 'Habilitar usuario',
      description: deshabilitar
        ? `El usuario «${usuario.nombre}» no podrá iniciar sesión hasta que se reactive.`
        : `Se reactivará el acceso de «${usuario.nombre}».`,
      confirmLabel: deshabilitar ? 'Deshabilitar' : 'Habilitar',
      variant: deshabilitar ? 'destructive' : 'default',
      action: () => setUsuarioActivoAdmin(usuario.id, !deshabilitar),
      successMessage: deshabilitar ? 'Usuario deshabilitado.' : 'Usuario habilitado.',
    })
  }

  return (
    <div className="inline-flex flex-nowrap items-center justify-end gap-1 print:hidden">
      <RowActions viewHref={base} editHref={`${base}/editar`} />
      {!isSelf ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={
            usuario.activo
              ? 'h-7 shrink-0 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive'
              : 'h-7 shrink-0 gap-1 px-2 text-xs'
          }
          onClick={() => void toggleActivo()}
        >
          {usuario.activo ? (
            <>
              <UserX className="h-3.5 w-3.5" />
              Deshabilitar
            </>
          ) : (
            <>
              <UserCheck className="h-3.5 w-3.5" />
              Habilitar
            </>
          )}
        </Button>
      ) : null}
    </div>
  )
}
