import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { TiemposMuertosClient } from './tiempos-muertos-client'

export default async function TiemposMuertosPage() {
  const [rows, maquinas] = await Promise.all([
    prisma.tiempoMuerto.findMany({
      orderBy: { fechaInicio: 'desc' },
      include: { maquina: true },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
  ])

  const raw = toPlain(rows) as Array<{
    id: string
    maquinaId: string | null
    maquina: { nombre: string } | null
    fechaInicio: string
    fechaFin: string | null
    produccionM2PorHora: string
    m3Perdidos: string
    motivo: string | null
    observaciones: string | null
  }>

  const initial = raw.map((r) => ({
    id: String(r.id),
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    maquinaNombre: r.maquina?.nombre ?? null,
    fechaInicio: r.fechaInicio,
    fechaFin: r.fechaFin,
    produccionM2PorHora: String(r.produccionM2PorHora),
    m3Perdidos: String(r.m3Perdidos),
    motivo: r.motivo ?? null,
    observaciones: r.observaciones ?? null,
  }))

  const maquinasPlain = (toPlain(maquinas) as Array<{ id: string; nombre: string; sector?: string | null }>).map(
    (m) => ({
      id: String(m.id),
      nombre: m.nombre,
      sector: m.sector ?? null,
    })
  )

  return <TiemposMuertosClient initial={initial} maquinas={maquinasPlain} />
}
