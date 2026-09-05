import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { resolvePostLoginPath } from '@/lib/post-login-redirect'
import { LoginForm } from './login-form'
import { SanitizeLoginUrl } from './sanitize-login-url'

type LoginPageProps = {
  searchParams?: { callbackUrl?: string | string[] }
}

function readCallbackUrl(searchParams?: LoginPageProps['searchParams']): string | undefined {
  const raw = searchParams?.callbackUrl
  const value = Array.isArray(raw) ? raw[0] : raw
  if (!value?.trim()) return undefined
  try {
    const path = value.startsWith('/') ? value : new URL(value).pathname
    return path.startsWith('/dashboard') ? path : undefined
  } catch {
    return undefined
  }
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getServerSession(authOptions)
  if (session?.user) {
    redirect(
      resolvePostLoginPath(
        session.user.rolNombre,
        session.user.permisosVistas ?? [],
        readCallbackUrl(searchParams)
      )
    )
  }

  const callbackUrl = readCallbackUrl(searchParams)

  return (
    <>
      <SanitizeLoginUrl callbackUrl={callbackUrl} />
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-primary/10 to-background p-4">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">SIGO Madexpo</h1>
          <p className="text-sm text-muted-foreground mt-1">On-premise · acceso por RUT</p>
        </div>
        <LoginForm callbackUrl={callbackUrl} />
      </div>
    </>
  )
}
