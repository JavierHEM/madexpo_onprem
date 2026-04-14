import Link from 'next/link'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getSalidasScorecard } from '@/lib/server/salidas-scorecard'
import { KpiScorecardStrip } from '@/components/kpi/kpi-scorecard-strip'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateTimeCL } from '@/lib/date'
import { SALIDA_DOC_ESTADO } from '@/lib/salida-constants'

export default async function VentasSalidasListPage() {
  const session = await getServerSession(authOptions)
  const [docs, kpi] = await Promise.all([
    prisma.salidaDocumento.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        _count: { select: { lineas: true } },
      },
    }),
    getSalidasScorecard(),
  ])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Salidas</h1>
          <p className="text-sm text-muted-foreground">
            Registro operativo de salida de paquetes (venta / traslado / muestra). Para consultar stock use{' '}
            <Link href="/dashboard/inventario" className="text-primary underline underline-offset-2">
              Inventario
            </Link>
            . Usuario: <span className="font-medium text-foreground">{session?.user?.rut ?? '—'}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/inventario">Inventario</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/ventas-salidas/nuevo">Nuevo documento</Link>
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Indicadores</h2>
        <KpiScorecardStrip
          items={[
            {
              label: 'Borradores',
              value: String(kpi.borradores),
              hint: 'Documentos pendientes de confirmar',
            },
            {
              label: 'Confirmadas',
              value: String(kpi.confirmadas),
              hint: 'Total histórico',
              variant: 'primary',
            },
            {
              label: 'Anuladas',
              value: String(kpi.anuladas),
              variant: 'muted',
            },
            {
              label: 'Hoy · documentos',
              value: String(kpi.docsConfirmadosHoy),
              hint: 'Salidas confirmadas hoy',
            },
            {
              label: 'Hoy · paquetes',
              value: String(kpi.paquetesLineasHoy),
              hint: 'Líneas en documentos confirmados hoy',
              variant: 'primary',
            },
            {
              label: 'Mes · paquetes',
              value: String(kpi.paquetesLineasMes),
              hint: `${kpi.docsConfirmadosMes} documentos confirmados en el mes`,
            },
          ]}
        />
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha / hora</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Líneas</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  No hay documentos. Cree un borrador para comenzar.
                </TableCell>
              </TableRow>
            ) : (
              docs.map((d) => (
                <TableRow key={d.id.toString()}>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDateTimeCL(d.fechaHora)}
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate">{d.cliente || '—'}</TableCell>
                  <TableCell>{d.tipoSalida}</TableCell>
                  <TableCell>
                    <span
                      className={
                        d.estado === SALIDA_DOC_ESTADO.confirmada
                          ? 'font-medium text-primary'
                          : d.estado === SALIDA_DOC_ESTADO.borrador
                            ? 'text-foreground'
                            : 'text-muted-foreground'
                      }
                    >
                      {d.estado}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">{d._count.lineas}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/dashboard/ventas-salidas/${d.id.toString()}`}>Abrir</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
