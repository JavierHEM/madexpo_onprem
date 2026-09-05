import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { validateCredentials } from '@/lib/auth-credentials'
import { loadAuthUserById } from '@/lib/auth-user-db'
import { checkRateLimit, resetRateLimit } from '@/lib/server/rate-limit'
import { normalizeRut } from '@/lib/rut'
import { buildSessionUserFlags } from '@/lib/session-user'

export const SESSION_MAX_AGE = 60 * 60 * 8 // 8 h
/** Revalidar rol/permisos desde la BD como máximo cada 5 min (evita 2 queries por request). */
const AUTH_DB_REFRESH_MS = 5 * 60 * 1000

function applyAuthUserToToken(
  token: Record<string, unknown>,
  db: {
    id: string
    name: string
    email: string
    rut: string
    rolNombre: string
    permisosVistas: string[]
  }
) {
  token.id = db.id
  token.sub = db.id
  token.name = db.name
  token.email = db.email
  token.rut = db.rut
  token.rolNombre = db.rolNombre
  token.permisosVistas = db.permisosVistas
  token.authRefreshedAt = Date.now()
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
    maxAge: SESSION_MAX_AGE,
  },
  pages: {
    signIn: '/login',
  },
  providers: [
    CredentialsProvider({
      id: 'rut-password',
      name: 'RUT',
      credentials: {
        rut: { label: 'RUT', type: 'text', placeholder: '12.345.678-9' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        const rawRut = credentials?.rut?.trim()
        const password = credentials?.password
        if (!rawRut || !password) return null

        const normalizedRut = normalizeRut(rawRut)
        const limit = checkRateLimit(`login:${normalizedRut}`)
        if (!limit.ok) {
          throw new Error('Demasiados intentos fallidos. Intente más tarde.')
        }

        const user = await validateCredentials(rawRut, password)
        if (!user) {
          return null
        }

        resetRateLimit(`login:${normalizedRut}`)
        return user
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        const authUser = user as {
          id?: string
          name?: string | null
          email?: string | null
          rut?: string
          rolNombre?: string
          permisosVistas?: string[]
        }
        const userId = authUser.id ?? token.sub ?? ''
        applyAuthUserToToken(token as Record<string, unknown>, {
          id: userId,
          name: authUser.name ?? '',
          email: authUser.email ?? '',
          rut: authUser.rut ?? '',
          rolNombre: authUser.rolNombre ?? '',
          permisosVistas: authUser.permisosVistas ?? [],
        })
        return token
      }

      const userId = (token.id as string | undefined) ?? (token.sub as string | undefined)
      if (!userId) return token

      const lastRefresh = (token.authRefreshedAt as number | undefined) ?? 0
      const shouldRefreshFromDb =
        trigger === 'update' || Date.now() - lastRefresh > AUTH_DB_REFRESH_MS

      if (shouldRefreshFromDb) {
        const db = await loadAuthUserById(userId)
        if (db) {
          applyAuthUserToToken(token as Record<string, unknown>, db)
        }
      }

      return token
    },
    async session({ session, token }) {
      if (!session.user) return session

      const rolNombre = (token.rolNombre as string) ?? ''
      const flags = buildSessionUserFlags(rolNombre)

      session.user.id = (token.id as string) ?? (token.sub as string) ?? ''
      session.user.rut = (token.rut as string) ?? ''
      session.user.permisosVistas = (token.permisosVistas as string[] | undefined) ?? []
      if (token.name) session.user.name = token.name as string
      if (token.email) session.user.email = token.email as string

      session.user.rolNombre = flags.rolNombre
      session.user.isAdmin = flags.isAdmin
      session.user.isViewer = flags.isViewer
      session.user.canEdit = flags.canEdit
      session.user.canAccessVerInventario = flags.canAccessVerInventario

      return session
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
}
