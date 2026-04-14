import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { RecepcionForm } from '../recepcion-form'

export default async function NuevaRecepcionPage() {
  const [proveedores, predios, trozos] = await Promise.all([
    prisma.proveedor.findMany({ orderBy: { nombre: 'asc' } }),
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
        proveedores={toPlain(proveedores).map((p: { id: string; nombre: string }) => ({
          id: String(p.id),
          nombre: p.nombre,
        }))}
        predios={toPlain(predios).map((p: { id: string; nombre: string; proveedorId: string | null }) => ({
          id: String(p.id),
          nombre: p.nombre,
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
