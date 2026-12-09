import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { getRecepcionKPIs } from '@/lib/server/recepcion-kpis'
import { RecepcionKpiCard } from '@/components/recepcion/recepcion-kpi-card'
import { getLargoNominalRecepcion } from '@/lib/server/recepciones-report-data'
import { RecepcionClient } from './recepcion-client'
import type { RecepcionRow } from '@/lib/recepcion-types'

export default async function RecepcionListPage() {
  const [kpis, largoNominal, rows] = await Promise.all([
    getRecepcionKPIs(),
    getLargoNominalRecepcion(),
    prisma.recepcion.findMany({
      orderBy: { fecha: 'desc' },
      take: 500,
      include: {
        proveedor: true,
        predio: true,
        detalles: { include: { trozo: true } },
      },
    }),
  ])

  const plain = toPlain(rows) as {
    id: number
    numeroGuia: string
    fecha: string
    patente: string | null
    chofer: string | null
    tipoMadera: string | null
    observaciones: string | null
    proveedor: { nombre: string; rut?: string | null } | null
    predio: { nombre: string; rol?: string | null; certificacion?: string | null } | null
    predioRol: string | null
    predioCertificacion: string | null
    detalles: {
      cantidad: number
      cantidadRechazo: number
      mts3: string
      mts3Rechazo: string
      trozo: { medida: string; nombre: string } | null
    }[]
  }[]

  const listRows: RecepcionRow[] = plain.map((r) => {
    let m3Jas = 0
    let m3Rechazo = 0
    const detalles = r.detalles.map((d) => {
      const ok = parseFloat(String(d.mts3))
      const rej = parseFloat(String(d.mts3Rechazo))
      m3Jas += ok
      m3Rechazo += rej
      return {
        nombre: d.trozo?.nombre ?? '—',
        medida: d.trozo?.medida ?? '—',
        cantidad: d.cantidad,
        cantidadRechazo: d.cantidadRechazo,
        mts3: String(d.mts3),
        mts3Rechazo: String(d.mts3Rechazo),
      }
    })
    return {
      id: r.id,
      numeroGuia: r.numeroGuia,
      fecha: typeof r.fecha === 'string' ? r.fecha : (r.fecha as Date).toISOString(),
      m3Jas,
      m3Rechazo,
      proveedor: r.proveedor,
      predio: r.predio ? { nombre: r.predio.nombre } : null,
      predioRol: r.predioRol ?? r.predio?.rol ?? null,
      predioCertificacion: r.predioCertificacion ?? r.predio?.certificacion ?? null,
      patente: r.patente,
      chofer: r.chofer,
      tipoMadera: r.tipoMadera,
      observaciones: r.observaciones,
      detalles,
    }
  })

  return (
    <div className="space-y-6">
      <RecepcionClient
        rows={listRows}
        largoNominal={largoNominal}
        kpis={
          <RecepcionKpiCard
            registrosDia={kpis.registrosDia}
            registrosAyer={kpis.registrosAyer}
            m3JasDia={kpis.m3JasDia}
            m3JasMes={kpis.m3JasMes}
            m3JasMesAnterior={kpis.m3JasMesAnterior}
            m3RechazoMes={kpis.m3RechazoMes}
            diametroDia={kpis.diametroDia}
          />
        }
      />
    </div>
  )
}
