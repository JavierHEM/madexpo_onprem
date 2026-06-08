import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { canAccessReportes } from '@/lib/roles'

export default async function ReportesLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  const rol = session?.user?.rolNombre ?? ''
  if (!session?.user || !canAccessReportes(rol)) {
    redirect('/dashboard')
  }
  return <>{children}</>
}
