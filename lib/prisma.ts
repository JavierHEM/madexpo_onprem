import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

/** El proxy de Prisma puede exponer la clave sin delegate real; comprobamos findMany. */
function clientHasDelegate(
  c: PrismaClient | undefined,
  key: 'remanufactura' | 'merma' | 'stockCanchaDiario'
): boolean {
  if (!c) return false
  const d = (c as unknown as Record<string, { findMany?: unknown } | undefined>)[key]
  return typeof d?.findMany === 'function'
}

function clientHasSalidaNumeroDocumento(c: PrismaClient): boolean {
  const runtime = (
    c as unknown as {
      _runtimeDataModel?: { models?: Record<string, { fields?: { name: string }[] }> }
    }
  )._runtimeDataModel
  const fields = runtime?.models?.SalidaDocumento?.fields
  return fields?.some((f) => f.name === 'numeroDocumento') ?? false
}

function clientIsUsable(c: PrismaClient | undefined): boolean {
  if (
    !c ||
    !clientHasDelegate(c, 'remanufactura') ||
    !clientHasDelegate(c, 'merma') ||
    !clientHasDelegate(c, 'stockCanchaDiario')
  ) {
    return false
  }
  return clientHasSalidaNumeroDocumento(c)
}

/**
 * En desarrollo, el singleton global puede quedar con un PrismaClient viejo (sin delegates nuevos)
 * tras `prisma generate` sin reiniciar el servidor. Recreamos el cliente si falta un modelo esperado.
 */
function getPrisma(): PrismaClient {
  const existing = globalForPrisma.prisma
  if (existing && clientIsUsable(existing)) {
    return existing
  }
  if (existing) {
    void existing.$disconnect().catch(() => {})
    globalForPrisma.prisma = undefined
  }
  const client = new PrismaClient()
  if (!clientIsUsable(client)) {
    throw new Error(
      'Prisma Client desactualizado. Detenga npm run dev, ejecute npx prisma generate (y migraciones si aplica) y reinicie.'
    )
  }
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = client
  }
  return client
}

export const prisma = getPrisma()
