import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProduccionForm } from '../../../produccion-form'

export default async function EditarProduccionPage({ params }: { params: { id: string } }) {
  const reg = await prisma.aserrio.findUnique({
    where: { id: BigInt(params.id) },
    include: { detalles: { include: { producto: true } } },
  })
  if (!reg || reg.tipoRegistro === 'consumo') notFound()

  const det = reg.detalles[0]
  const turnoRaw = (reg.turno || '').toLowerCase()
  const turno: 'dia' | 'tarde' =
    turnoRaw.includes('tarde') || turnoRaw.includes('noche') ? 'tarde' : 'dia'

  const [machines, productos] = await Promise.all([
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.producto.findMany({
      orderBy: { nombre: 'asc' },
      include: { subcategoria: true },
    }),
  ])

  const r = toPlain(reg) as unknown as { id: string; fecha: string; maquinaId: string | null }

  const registro = {
    id: String(r.id),
    fecha: r.fecha,
    turno,
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    productoId: det?.productoId != null ? String(det.productoId) : null,
    cantidad: det?.cantidad ?? 0,
    motivo: det?.motivoProduccion ?? null,
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Editar producción</h1>
      <ProduccionForm
        machines={toPlain(machines).map((m: { id: string; nombre: string; sector?: string | null; codigo?: string | null }) => ({
          id: String(m.id),
          nombre: m.nombre,
          sector: m.sector ?? null,
          codigo: m.codigo ?? null,
        }))}
        productos={toPlain(productos).map(
          (p: {
            id: string
            nombre: string
            mts3: string
            piezasPorPaquete?: number | null
            subcategoria: { nombre: string } | null
          }) => ({
            id: String(p.id),
            nombre: p.nombre,
            mts3: String(p.mts3),
            piezasPorPaquete: p.piezasPorPaquete ?? null,
            subcategoriaNombre: p.subcategoria?.nombre ?? null,
          })
        )}
        registro={registro}
      />
    </div>
  )
}
