import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { normalizeRut, validateRut } from '@/lib/rut'

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 8, // 8 h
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

        const rut = normalizeRut(rawRut)
        if (!validateRut(rut)) return null

        const usuario = await prisma.usuario.findUnique({
          where: { rut },
          include: { rol: true },
        })
        if (!usuario || !usuario.activo) return null

        const ok = await bcrypt.compare(password, usuario.passwordHash)
        if (!ok) return null

        const rolNombre = usuario.rol?.nombre?.trim() ?? ''

        return {
          id: usuario.id,
          name: usuario.nombre ?? usuario.rut ?? '',
          email: usuario.email ?? `${usuario.rut ?? 'user'}@sigo.local`,
          rut: usuario.rut ?? '',
          rolNombre,
          permisosVistas: usuario.permisosVistas ?? [],
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.rut = (user as { rut?: string }).rut ?? ''
        token.rolNombre = (user as { rolNombre?: string }).rolNombre ?? ''
        token.permisosVistas = (user as { permisosVistas?: string[] }).permisosVistas ?? []
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.rut = token.rut as string
        session.user.rolNombre = (token.rolNombre as string) ?? ''
        session.user.isAdmin = (token.rolNombre as string)?.toLowerCase() === 'admin'
        session.user.permisosVistas = (token.permisosVistas as string[] | undefined) ?? []
      }
      return session
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
}
