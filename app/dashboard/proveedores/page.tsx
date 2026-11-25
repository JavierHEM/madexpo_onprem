import { prisma } from '@/lib/prisma'
import { toPlain } from '@/lib/json'
import { ProveedoresClient } from './proveedores-client'

export default async function ProveedoresPage() {
  const [proveedores, regiones, ciudades, comunas] = await Promise.all([
    prisma.proveedor.findMany({
      orderBy: { nombre: 'asc' },
      include: {
        predios: { orderBy: { nombre: 'asc' } },
        preciosPactados: { orderBy: { createdAt: 'desc' } },
      },
    }),
    prisma.region.findMany({ orderBy: { regNombre: 'asc' } }),
    prisma.ciudad.findMany({ orderBy: { ciuNombre: 'asc' } }),
    prisma.comuna.findMany({ orderBy: { comNombre: 'asc' } }),
  ])

  const ciudadesP = toPlain(ciudades) as { id: string; ciuNombre: string; idRegion: string | number }[]
  const comunasP = toPlain(comunas) as { id: string; comNombre: string; idCiudad: string | number }[]
  const ciudadNombre = new Map(ciudadesP.map((c) => [String(c.id), c.ciuNombre]))
  const comunaNombre = new Map(comunasP.map((c) => [String(c.id), c.comNombre]))

  const provP = toPlain(proveedores) as {
    id: string
    rut: string
    nombre: string
    precioM3Jas: string | number
    preciosPactados: { id: string; precioM3Jas: string | number; createdAt: string }[]
    predios: {
      id: string
      nombre: string
      certificacion: string | null
      rol: string
      regionId: number | string | null
      ciudadId: string | null
      comunaId: string | null
    }[]
  }[]

  const initial = provP.map((prov) => ({
    id: String(prov.id),
    rut: prov.rut,
    nombre: prov.nombre,
    precioM3Jas: Number(prov.preciosPactados?.[0]?.precioM3Jas) || 0,
    historial: (prov.preciosPactados ?? []).map((precio) => ({
      id: String(precio.id),
      precioM3Jas: Number(precio.precioM3Jas) || 0,
      createdAt: precio.createdAt,
    })),
    predios: prov.predios.map((pr) => {
      const ciuId = pr.ciudadId != null ? String(pr.ciudadId) : null
      const comId = pr.comunaId != null ? String(pr.comunaId) : null
      const ciu = ciuId ? ciudadNombre.get(ciuId) ?? '—' : '—'
      const com = comId ? comunaNombre.get(comId) ?? '—' : '—'
      return {
        id: String(pr.id),
        nombre: pr.nombre,
        certificacion: pr.certificacion ?? null,
        rol: pr.rol,
        regionId: pr.regionId != null ? String(pr.regionId) : null,
        ciudadId: ciuId,
        comunaId: comId,
        ciudadNombre: ciu,
        comunaNombre: com,
      }
    }),
  }))

  return (
    <ProveedoresClient
      initial={initial}
      regiones={toPlain(regiones).map((x: { id: number; regNombre: string }) => ({
        id: String(x.id),
        nombre: x.regNombre,
      }))}
      ciudades={ciudadesP.map((x) => ({
        id: String(x.id),
        nombre: x.ciuNombre,
        idRegion: String(x.idRegion),
      }))}
      comunas={comunasP.map((x) => ({
        id: String(x.id),
        nombre: x.comNombre,
        idCiudad: String(x.idCiudad),
      }))}
    />
  )
}
