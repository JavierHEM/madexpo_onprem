import { redirect } from 'next/navigation'

/** Los predios se administran junto a los proveedores. */
export default function PrediosPage() {
  redirect('/dashboard/proveedores')
}
