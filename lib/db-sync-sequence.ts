import { prisma } from '@/lib/prisma'

/** Tablas maestras con `id` BIGINT IDENTITY / autoincrement. */
const BIGINT_ID_TABLES = new Set([
  'proveedores',
  'predios',
  'trozos',
  'maquinas',
  'categorias',
  'subcategorias',
  'centro_costo',
  'productos',
  'proceso_configuraciones',
])

/**
 * Alinea la secuencia de PostgreSQL con MAX(id).
 * Necesario cuando se importaron filas con id explícito y el próximo INSERT choca (P2002 en id).
 */
export async function syncIdentitySequence(table: string): Promise<void> {
  if (!BIGINT_ID_TABLES.has(table)) {
    throw new Error(`Secuencia no configurada para tabla: ${table}`)
  }
  await prisma.$executeRawUnsafe(
    `SELECT setval(
      pg_get_serial_sequence('public.${table}', 'id'),
      COALESCE((SELECT MAX(id) FROM public.${table}), 0),
      true
    )`
  )
}

export function isUniqueConstraintOnId(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('code' in err)) return false
  if ((err as { code: string }).code !== 'P2002') return false
  const target = (err as { meta?: { target?: string[] } }).meta?.target
  return Array.isArray(target) && target.includes('id')
}

/** Ejecuta un create; si falla por id duplicado de secuencia, sincroniza y reintenta una vez. */
export async function createWithSyncedId<T>(table: string, createFn: () => Promise<T>): Promise<T> {
  try {
    return await createFn()
  } catch (e) {
    if (!isUniqueConstraintOnId(e)) throw e
    await syncIdentitySequence(table)
    return await createFn()
  }
}
