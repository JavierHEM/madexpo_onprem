'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { resolvePaqueteParaInventario } from '@/lib/resolve-paquete-inventario'

/** Resolución de QR para toma de inventario (solo servidor). */
export async function resolveQrInventario(raw: string) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) throw new Error('No autenticado')

  const res = await resolvePaqueteParaInventario(raw)
  if (!res.ok) throw new Error(res.error)
  if (!res.paquete.producto) throw new Error('Paquete sin producto asociado')
  return res.paquete
}
