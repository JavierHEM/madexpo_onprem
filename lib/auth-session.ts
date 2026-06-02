import { cookies } from 'next/headers'
import { encode } from 'next-auth/jwt'
import type { JWT } from 'next-auth/jwt'
import type { AuthUser } from '@/lib/auth-credentials'
import { SESSION_MAX_AGE, authOptions } from '@/lib/auth'

function sessionCookieName(): string {
  const secure = process.env.NEXTAUTH_URL?.startsWith('https://') ?? false
  return secure ? '__Secure-next-auth.session-token' : 'next-auth.session-token'
}

/** Emite la cookie de sesión JWT compatible con NextAuth. */
export async function setAuthSessionCookie(user: AuthUser): Promise<void> {
  const secret = authOptions.secret ?? process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET no configurado')

  const defaultToken = {
    name: user.name,
    email: user.email,
    picture: null,
    sub: user.id,
  } as JWT

  let token: JWT = defaultToken
  if (authOptions.callbacks?.jwt) {
    token = (await authOptions.callbacks.jwt({
      token: defaultToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        rut: user.rut,
        rolNombre: user.rolNombre,
        permisosVistas: user.permisosVistas,
      },
      account: null,
      trigger: 'signIn',
    })) as JWT
  }

  const sessionToken = await encode({
    token,
    secret,
    maxAge: SESSION_MAX_AGE,
  })

  const secure = process.env.NEXTAUTH_URL?.startsWith('https://') ?? false
  cookies().set(sessionCookieName(), sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure,
    maxAge: SESSION_MAX_AGE,
  })
}
