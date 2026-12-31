import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { canAccessReportesRecepcion } from '@/lib/roles'

export default async function ReportesLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  const rol = session?.user?.rolNombre ?? ''
  if (!session?.user || !canAccessReportesRecepcion(rol, session.user.permisosVistas)) {
    redirect('/dashboard')
  }
  return <>{children}</>
}
