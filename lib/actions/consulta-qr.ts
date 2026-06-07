'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { consultarPaquetePorCodigo } from '@/lib/server/consulta-qr'
import type { ConsultaQrResponse } from '@/lib/consulta-qr-types'

export async function buscarPaqueteQr(raw: string): Promise<ConsultaQrResponse> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return { ok: false, error: 'No autenticado' }
  return consultarPaquetePorCodigo(raw)
}
