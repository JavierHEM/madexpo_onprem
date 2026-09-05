'use server'

import { redirect } from 'next/navigation'
import { validateCredentials } from '@/lib/auth-credentials'
import { setAuthSessionCookie } from '@/lib/auth-session'
import { resolvePostLoginPath } from '@/lib/post-login-redirect'
import { normalizeRut } from '@/lib/rut'
import { checkRateLimit, resetRateLimit } from '@/lib/server/rate-limit'

export type LoginActionState = {
  error?: string
} | null

export async function loginAction(
  _prev: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const rut = String(formData.get('rut') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const callbackUrl = String(formData.get('callbackUrl') ?? '').trim() || undefined

  if (!rut || !password) {
    return { error: 'RUT y contraseña son obligatorios.' }
  }

  const normalizedRut = normalizeRut(rut)
  const limit = checkRateLimit(`login:${normalizedRut}`)
  if (!limit.ok) {
    return { error: 'Demasiados intentos fallidos. Intente más tarde.' }
  }

  const user = await validateCredentials(rut, password)
  if (!user) {
    return { error: 'RUT o contraseña incorrectos.' }
  }

  resetRateLimit(`login:${normalizedRut}`)
  await setAuthSessionCookie(user)

  redirect(resolvePostLoginPath(user.rolNombre, user.permisosVistas, callbackUrl))
}
