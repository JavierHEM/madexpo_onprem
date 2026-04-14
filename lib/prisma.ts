import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

/** El proxy de Prisma puede exponer la clave sin delegate real; comprobamos findMany. */
function clientHasRemanufactura(c: PrismaClient | undefined): boolean {
  if (!c) return false
  const d = (c as unknown as { remanufactura?: { findMany?: unknown } }).remanufactura
  return typeof d?.findMany === 'function'
}

/**
 * En desarrollo, el singleton global puede quedar con un PrismaClient viejo (sin delegates nuevos)
 * tras `prisma generate` sin reiniciar el servidor. Recreamos el cliente si falta un modelo esperado.
 */
function getPrisma(): PrismaClient {
  const existing = globalForPrisma.prisma
  if (clientHasRemanufactura(existing)) {
    return existing!
  }
  if (existing) {
    void existing.$disconnect().catch(() => {})
    globalForPrisma.prisma = undefined
  }
  const client = new PrismaClient()
  if (!clientHasRemanufactura(client)) {
    throw new Error(
      'Prisma Client sin modelo remanufactura. Detenga npm run dev, ejecute npx prisma generate y npx prisma db push, y reinicie.'
    )
  }
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = client
  }
  return client
}

export const prisma = getPrisma()
