import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ConsumoForm } from '../../../consumo-form'

export default async function EditarConsumoPage({ params }: { params: { id: string } }) {
  const [reg, trozos] = await Promise.all([
    prisma.aserrio.findUnique({
      where: { id: BigInt(params.id) },
      include: { entradas: true },
    }),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
  ])
  if (!reg || reg.tipoRegistro !== 'consumo') notFound()

  const r = toPlain(reg) as unknown as {
    id: string
    fecha: string
    entradas: { trozoId: string; cantidad: number }[]
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Editar consumo</h1>
      <ConsumoForm
        trozos={toPlain(trozos).map((t: { id: string; medida: string; mts3: string }) => ({
          id: String(t.id),
          medida: t.medida,
          mts3: String(t.mts3),
        }))}
        registro={{
          id: String(r.id),
          fecha: r.fecha,
          entradas: r.entradas.map((e) => ({
            trozoId: String(e.trozoId),
            cantidad: e.cantidad,
          })),
        }}
      />
    </div>
  )
}
