import { redirect } from 'next/navigation'

/** Las subcategorías se administran junto a las categorías. */
export default function SubcategoriasPage() {
  redirect('/dashboard/categorias')
}
