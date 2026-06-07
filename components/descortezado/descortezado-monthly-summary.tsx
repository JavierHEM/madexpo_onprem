'use client'

import { useMemo } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatNumberChile } from '@/lib/format'
import type { DescortezadoProductionRow } from './types'

function normalizeDateInput(date: string | Date): string {
  if (typeof date === 'string') {
    if (date.includes('T')) return date.split('T')[0]!
    return date.slice(0, 10)
  }
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function DescortezadoMonthlySummary({ production }: { production: DescortezadoProductionRow[] }) {
  const { firstDayStr, lastDayStr } = useMemo(() => {
    const today = new Date()
    const first = new Date(today.getFullYear(), today.getMonth(), 1)
    const last = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    return {
      firstDayStr: normalizeDateInput(first),
      lastDayStr: normalizeDateInput(last),
    }
  }, [])

  const { monthlySummary, totals, rechazoManualM3Total } = useMemo(() => {
    const monthRecords = production.filter((item) => {
      const d = normalizeDateInput(item.fecha)
      return d >= firstDayStr && d <= lastDayStr
    })

    const summaryMap = new Map<
      string,
      {
        trozoId: string
        medida: string
        nombre: string
        cantidadTotal: number
        m3Total: number
        rechazoCantidadTotal: number
        rechazoM3Total: number
      }
    >()

    let rechazoManualM3Total = 0

    monthRecords.forEach((record) => {
      rechazoManualM3Total += parseFloat(record.m3RechazoManual || '0') || 0
      if (!record.detalles?.length) return
      record.detalles.forEach((detalle) => {
        if (!detalle.trozo) return
        const tid = detalle.trozoId
        const medida = detalle.trozo.medida
        const nombre = detalle.trozo.nombre
        if (!summaryMap.has(tid)) {
          summaryMap.set(tid, {
            trozoId: tid,
            medida,
            nombre,
            cantidadTotal: 0,
            m3Total: 0,
            rechazoCantidadTotal: 0,
            rechazoM3Total: 0,
          })
        }
        const s = summaryMap.get(tid)!
        s.cantidadTotal += detalle.cantidad || 0
        s.m3Total += parseFloat(detalle.mts3?.toString() || '0')
        s.rechazoCantidadTotal += detalle.cantidadRechazo || 0
        s.rechazoM3Total += parseFloat(detalle.mts3Rechazo?.toString() || '0')
      })
    })

    const monthlySummary = Array.from(summaryMap.values()).sort(
      (a, b) => (parseFloat(a.medida) || 0) - (parseFloat(b.medida) || 0)
    )

    const totals = monthlySummary.reduce(
      (acc, item) => {
        acc.cantidadTotal += item.cantidadTotal
        acc.m3Total += item.m3Total
        acc.rechazoCantidadTotal += item.rechazoCantidadTotal
        acc.rechazoM3Total += item.rechazoM3Total
        return acc
      },
      { cantidadTotal: 0, m3Total: 0, rechazoCantidadTotal: 0, rechazoM3Total: 0 }
    )

    return { monthlySummary, totals, rechazoManualM3Total }
  }, [production, firstDayStr, lastDayStr])

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="border-b bg-muted/50 hover:bg-muted/50">
            <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Medida</TableHead>
            <TableHead className="text-xs font-semibold uppercase text-muted-foreground">Nombre</TableHead>
            <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
              Cantidad total
            </TableHead>
            <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
              Rechazo (piezas)
            </TableHead>
            <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
              Total (M³ JAS)
            </TableHead>
            <TableHead className="text-right text-xs font-semibold uppercase text-muted-foreground">
              Rechazo (M³ JAS)
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {monthlySummary.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                No hay registros de descortezado en el mes en curso.
              </TableCell>
            </TableRow>
          ) : (
            <>
              {monthlySummary.map((summary) => (
                <TableRow key={summary.trozoId} className="border-b border-border/60">
                  <TableCell className="font-medium">
                    {summary.medida.includes('"') ? summary.medida : `${summary.medida}"`}
                  </TableCell>
                  <TableCell>{summary.nombre}</TableCell>
                  <TableCell className="text-right font-medium">{summary.cantidadTotal}</TableCell>
                  <TableCell className="text-right font-medium">{summary.rechazoCantidadTotal}</TableCell>
                  <TableCell className="text-right font-medium">{formatNumberChile(summary.m3Total)}</TableCell>
                  <TableCell className="text-right font-medium">
                    {formatNumberChile(summary.rechazoM3Total)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="border-t-2 border-border bg-muted/30 font-semibold">
                <TableCell colSpan={2}>Total del mes</TableCell>
                <TableCell className="text-right">{totals.cantidadTotal}</TableCell>
                <TableCell className="text-right">{totals.rechazoCantidadTotal}</TableCell>
                <TableCell className="text-right">{formatNumberChile(totals.m3Total)}</TableCell>
                <TableCell className="text-right">
                  {formatNumberChile(totals.rechazoM3Total + rechazoManualM3Total)}
                </TableCell>
              </TableRow>
              {rechazoManualM3Total > 0 ? (
                <TableRow className="text-sm text-muted-foreground">
                  <TableCell colSpan={5} className="text-right">
                    Incluye rechazo manual (m³ JAS)
                  </TableCell>
                  <TableCell className="text-right">{formatNumberChile(rechazoManualM3Total)}</TableCell>
                </TableRow>
              ) : null}
            </>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
