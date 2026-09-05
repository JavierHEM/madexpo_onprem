import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { resolvePostLoginPath } from '@/lib/post-login-redirect'

export default async function Home() {
  const session = await getServerSession(authOptions)
  if (session?.user) {
    redirect(
      resolvePostLoginPath(session.user.rolNombre, session.user.permisosVistas ?? [])
    )
  }
  redirect('/login')
}
