import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { precioPactadoActual } from '@/lib/precio-pactado'
import { RecepcionForm } from '../recepcion-form'

export default async function NuevaRecepcionPage() {
  const [proveedores, predios, trozos] = await Promise.all([
    prisma.proveedor.findMany({
      orderBy: { nombre: 'asc' },
      include: { preciosPactados: { select: { precioM3Jas: true, createdAt: true } } },
    }),
    prisma.predio.findMany({ orderBy: { nombre: 'asc' } }),
    prisma.trozo.findMany({ orderBy: { medida: 'asc' } }),
  ])
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Nueva Recepción</h1>
        <p className="mt-1 text-muted-foreground">Complete el formulario para registrar un ingreso.</p>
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
      />
    </div>
  )
}
