import type { DefaultSession } from 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      rut: string
      rolNombre: string
      isAdmin: boolean
      isViewer: boolean
      canEdit: boolean
      canAccessVerInventario: boolean
      permisosVistas: string[]
    } & DefaultSession['user']
  }

  interface User {
    rut?: string
    rolNombre?: string
    permisosVistas?: string[]
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    rut: string
    rolNombre: string
    permisosVistas: string[]
    /** Marca de tiempo (ms) del último refresh de permisos desde la BD. */
    authRefreshedAt?: number
  }
}
