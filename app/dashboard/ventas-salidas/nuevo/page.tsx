import { redirect } from 'next/navigation'
import { createSalidaDraft } from '@/lib/actions/salida-documentos'

export default async function NuevaSalidaPage() {
  const { id } = await createSalidaDraft()
  redirect(`/dashboard/ventas-salidas/${id}`)
}
