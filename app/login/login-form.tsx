'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Loader2 } from 'lucide-react'

const DEFAULT_CALLBACK = '/dashboard'

function loginErrorMessage(error: string | undefined): string {
  if (!error) return 'RUT o contraseña incorrectos.'
  if (error.includes('Demasiados intentos')) return error
  if (error === 'CredentialsSignin') return 'RUT o contraseña incorrectos.'
  return 'No se pudo iniciar sesión. Intente de nuevo.'
}

/** Navegación completa: la cookie de sesión viaja en la siguiente petición (evita race con middleware). */
function navigateAfterLogin(url: string) {
  window.location.assign(url)
}

export function LoginForm() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    setError(null)

    const formData = new FormData(e.currentTarget)
    const rut = String(formData.get('rut') ?? '')
    const password = String(formData.get('password') ?? '')

    try {
      const res = await signIn('rut-password', {
        rut,
        password,
        redirect: false,
        callbackUrl: DEFAULT_CALLBACK,
      })

      if (res?.error) {
        setPending(false)
        setError(loginErrorMessage(res.error))
        return
      }

      if (res?.ok) {
        const target =
          res.url && !res.url.includes('/login') ? res.url : DEFAULT_CALLBACK
        navigateAfterLogin(target)
        return
      }

      setPending(false)
      setError('No se pudo iniciar sesión. Intente de nuevo.')
    } catch {
      setPending(false)
      setError('Error de conexión. Verifique que el servidor esté activo.')
    }
  }

  return (
    <Card className="w-full max-w-md border-border shadow-lg">
      <CardHeader>
        <CardTitle>Iniciar sesión</CardTitle>
        <CardDescription>
          Usa tu <strong>RUT</strong> (no correo electrónico) y tu contraseña.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <div
              className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="rut">RUT</Label>
            <Input
              id="rut"
              name="rut"
              autoComplete="username"
              placeholder="12.345.678-9"
              required
              disabled={pending}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={pending}
            />
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button type="submit" disabled={pending} className="min-w-[120px]">
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Entrando…
              </>
            ) : (
              'Entrar'
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
