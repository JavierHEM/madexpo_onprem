'use client'

import { Calendar, Ruler, TreePine } from 'lucide-react'
import { KpiCard, KpiGrid, type KpiTrend } from '@/components/app'
import { fmtEntero, fmtM3Jas, fmtPct } from '@/lib/formato'

function signo(n: number, texto: string) {
  return n > 0 ? `+${texto}` : texto
}

export function RecepcionKpiCard({
  registrosDia,
  registrosAyer,
  m3JasDia,
  m3JasMes,
  m3JasMesAnterior,
  m3RechazoMes,
  diametroDia,
}: {
  registrosDia: number
  registrosAyer: number
  m3JasDia: number
  m3JasMes: number
  m3JasMesAnterior: number
  m3RechazoMes: number
  diametroDia: string | null
}) {
  const difCamiones = registrosDia - registrosAyer
  const trendCamiones: KpiTrend = {
    texto: difCamiones === 0 ? '= ayer' : signo(difCamiones, fmtEntero(difCamiones)),
    bueno: difCamiones === 0 ? null : difCamiones > 0,
    title: `Ayer: ${fmtEntero(registrosAyer)} recepciones`,
  }

  const varMes = m3JasMesAnterior > 0 ? (m3JasMes - m3JasMesAnterior) / m3JasMesAnterior : null
  const trendMes: KpiTrend | null =
    varMes == null
      ? null
      : {
          texto: signo(varMes, fmtPct(varMes, 1)),
          bueno: varMes === 0 ? null : varMes > 0,
          title: `Mismo período del mes anterior: ${fmtM3Jas(m3JasMesAnterior)} m³ JAS`,
        }

  const totalMes = m3JasMes + m3RechazoMes
  const pctRechazo = totalMes > 0 ? m3RechazoMes / totalMes : null

  return (
    <KpiGrid cols={5}>
      <KpiCard
        label="Camiones hoy"
        value={fmtEntero(registrosDia)}
        hint="Recepciones del día"
        icon={Calendar}
        trend={trendCamiones}
      />
      <KpiCard label="m³ JAS hoy" value={fmtM3Jas(m3JasDia)} hint="Aceptado, sin rechazo" icon={TreePine} />
      <KpiCard
        label="m³ JAS del mes"
        tone="madera"
        value={fmtM3Jas(m3JasMes)}
        hint="vs. mismo período del mes anterior"
        trend={trendMes}
      />
      <KpiCard
        label="Rechazo del mes"
        tone="destructive"
        value={fmtM3Jas(m3RechazoMes)}
        hint="m³ JAS rechazados"
        trend={pctRechazo == null ? null : { texto: fmtPct(pctRechazo, 1), bueno: null, title: 'Rechazo sobre el total recepcionado del mes' }}
      />
      <KpiCard
        label="Diámetro más recepcionado hoy"
        value={diametroDia ?? '—'}
        hint="Medida con más trozos del día"
        icon={Ruler}
      />
    </KpiGrid>
  )
}
