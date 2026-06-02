import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { AuthSessionProvider } from '@/components/providers/session-provider'
import { DashboardLayoutShell } from '@/components/layout/dashboard-layout'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/login')

  return (
    <AuthSessionProvider session={session}>
      <DashboardLayoutShell>{children}</DashboardLayoutShell>
    </AuthSessionProvider>
  )
}
