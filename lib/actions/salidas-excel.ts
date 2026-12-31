'use server'

import { canSeeNavHref } from '@/lib/permissions'
import { requireAuth } from '@/lib/server/auth-guard'
import { listSalidaLineasExcel } from '@/lib/server/salidas-lineas-excel'
import type { SalidaLineaExcel } from '@/lib/salidas-excel-types'

/** Líneas de las salidas visibles en el listado (mismos filtros de fecha) para el Excel. */
export async function getSalidaLineasParaExcel(desde?: string, hasta?: string): Promise<SalidaLineaExcel[]> {
  const auth = await requireAuth()
  if (!auth.isAdmin && !canSeeNavHref('/dashboard/ventas-salidas', auth.permisosVistas, auth.rolNombre)) {
    throw new Error('No tiene permisos para ver las salidas')
  }
  return listSalidaLineasExcel(desde?.trim() || undefined, hasta?.trim() || undefined)
}
