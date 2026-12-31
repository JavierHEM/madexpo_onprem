import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { canAccessReportes } from '@/lib/roles'

/** Solo admin y viewer (el rol operator no accede a producción ni al valorizado). */
export default async function ReportesRestringidosLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  if (!session?.user || !canAccessReportes(session.user.rolNombre ?? '')) {
    redirect('/dashboard/reportes')
  }
  return <>{children}</>
}
