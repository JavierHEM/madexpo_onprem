import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { MermasClient } from './mermas-client'

export default async function MermasPage() {
  const [rows, maquinas, centros] = await Promise.all([
    prisma.merma.findMany({
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      include: { maquina: true, centroCosto: true },
    }),
    prisma.maquina.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.centroCosto.findMany({ orderBy: { nombre: 'asc' } }),
  ])

  const raw = toPlain(rows) as Array<{
    id: string
    centroCostoId: string | null
    maquinaId: string | null
    fecha: string
    totalM3: string
    maquina: { nombre: string } | null
    centroCosto: { codigo: string; nombre: string } | null
  }>

  const initial = raw.map((r) => ({
    id: String(r.id),
    centroCostoId: r.centroCostoId != null ? String(r.centroCostoId) : null,
    maquinaId: r.maquinaId != null ? String(r.maquinaId) : null,
    fecha: r.fecha,
    totalM3: String(r.totalM3),
    maquinaNombre: r.maquina?.nombre ?? null,
    centroCostoLabel: r.centroCosto
      ? `${r.centroCosto.codigo} — ${r.centroCosto.nombre}`
      : null,
  }))

  const maquinasPlain = (
    toPlain(maquinas) as Array<{ id: string; nombre: string; sector?: string | null }>
  ).map((m) => ({
    id: String(m.id),
    nombre: m.nombre,
    sector: m.sector ?? null,
  }))

  const centrosPlain = (
    toPlain(centros) as Array<{ id: string; codigo: string; nombre: string }>
  ).map((c) => ({
    id: String(c.id),
    label: `${c.codigo} — ${c.nombre}`,
  }))

  return <MermasClient initial={initial} maquinas={maquinasPlain} centros={centrosPlain} />
}
