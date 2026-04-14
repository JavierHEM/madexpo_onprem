import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { normalizeRut } from '../lib/rut'

const prisma = new PrismaClient()

async function main() {
  const rut = process.env.SEED_ADMIN_RUT
  const password = process.env.SEED_ADMIN_PASSWORD

  if (!rut || !password) {
    console.log('Omitiendo seed: defina SEED_ADMIN_RUT y SEED_ADMIN_PASSWORD en .env')
    return
  }

  const normalized = normalizeRut(rut)
  const hash = await bcrypt.hash(password, 12)

  const rolAdmin = await prisma.rol.upsert({
    where: { nombre: 'admin' },
    create: {
      nombre: 'admin',
      descripcion: 'Acceso total al sistema y maestros',
      activo: true,
    },
    update: { activo: true },
  })

  await prisma.usuario.upsert({
    where: { rut: normalized },
    create: {
      rut: normalized,
      passwordHash: hash,
      nombre: 'Administrador',
      rolId: rolAdmin.id,
    },
    update: {
      passwordHash: hash,
      rolId: rolAdmin.id,
    },
  })

  console.log('Usuario administrador listo (rol admin). RUT:', normalized)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
