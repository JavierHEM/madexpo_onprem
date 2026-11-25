import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { precioPactadoActual } from '@/lib/precio-pactado'
import { RecepcionForm } from '../../recepcion-form'

export default async function EditarRecepcionPage({ params }: { params: { id: string } }) {
  const { id } = params
  const rid = parseInt(id, 10)
  if (Number.isNaN(rid)) notFound()

  const [rec, proveedores, predios, trozos] = await Promise.all([
    prisma.recepcion.findUnique({
      where: { id: rid },
      include: { detalles: true, extras: true },
    }),
    prisma.proveedor.findMany({
      orderBy: { nombre: 'asc' },
      include: { preciosPactados: { select: { precioM3Jas: true, createdAt: true } } },
    }),
    prisma.predio.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
  ])
  if (!rec) notFound()

  const r = toPlain(rec) as unknown as {
    id: number
    numeroGuia: string
    fecha: string
    proveedorId: string | null
    predioId: string | null
    patente: string | null
    chofer: string | null
    tipoMadera: string | null
    observaciones: string | null
    montoBono: string | number
    montoFlete: string | number
    extras: { concepto: string; monto: string | number }[]
    detalles: { trozoId: string | null; cantidad: number; cantidadRechazo: number }[]
  }

  const recepcion = {
    id: String(r.id),
    numeroGuia: r.numeroGuia,
    fecha: r.fecha,
    proveedorId: r.proveedorId != null ? String(r.proveedorId) : null,
    predioId: r.predioId != null ? String(r.predioId) : null,
    patente: r.patente,
    chofer: r.chofer,
    tipoMadera: r.tipoMadera,
    observaciones: r.observaciones,
    montoBono: Number(r.montoBono) || 0,
    montoFlete: Number(r.montoFlete) || 0,
    extras: (r.extras ?? []).map((extra) => ({
      concepto: extra.concepto,
      monto: Number(extra.monto) || 0,
    })),
    detalles: r.detalles
      .filter((d) => d.trozoId != null)
      .map((d) => ({
        trozoId: String(d.trozoId),
        cantidad: d.cantidad,
        cantidadRechazo: d.cantidadRechazo,
      })),
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Editar recepción</h1>
        <p className="mt-1 text-muted-foreground">Modifique los datos y guarde los cambios.</p>
      </header>
      <RecepcionForm
        proveedores={toPlain(proveedores).map(
          (p: {
            id: string
            nombre: string
            preciosPactados: { precioM3Jas: string | number; createdAt: string }[]
          }) => ({
            id: String(p.id),
            nombre: p.nombre,
            precioM3Jas: precioPactadoActual(
              p.preciosPactados.map((precio) => ({
                createdAt: precio.createdAt,
                precioM3Jas: Number(precio.precioM3Jas) || 0,
              }))
            ),
          })
        )}
        predios={toPlain(predios).map((p: { id: string; nombre: string; proveedorId: string | null; rol: string | null; certificacion: string | null }) => ({
          id: String(p.id),
          nombre: p.nombre,
          rol: p.rol ?? '',
          certificacion: p.certificacion ?? '',
          proveedorId: p.proveedorId != null ? String(p.proveedorId) : null,
        }))}
        trozos={toPlain(trozos).map((t: { id: string; nombre: string; medida: string; mts3: string }) => ({
          id: String(t.id),
          nombre: t.nombre,
          medida: t.medida,
          mts3: String(t.mts3),
        }))}
        recepcion={recepcion}
      />
    </div>
  )
}
