import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { LoginForm } from './login-form'
import { SanitizeLoginUrl } from './sanitize-login-url'

export default async function LoginPage() {
  const session = await getServerSession(authOptions)
  if (session) redirect('/dashboard')

  return (
    <>
      <SanitizeLoginUrl />
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-primary/10 to-background p-4">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">SIGO Madexpo</h1>
        <p className="text-sm text-muted-foreground mt-1">On-premise · acceso por RUT</p>
      </div>
      <LoginForm />
      </div>
    </>
  )
}
