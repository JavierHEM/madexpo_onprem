/**
 * Creación puntual (dev): usuario Javier.
 * Ejecutar: npx tsx scripts/create-user-javier.ts
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { normalizeRut, validateRut } from '../lib/rut'

const prisma = new PrismaClient()

const NOMBRE = 'Javier'
const RUT_RAW = '17301716-2'
const EMAIL = 'jelgueta@moduvia.cl'
/** Contraseña inicial; cambiar tras el primer login. */
const PASSWORD_TEMP = 'JavierMadexpo2025!'

async function main() {
  const rut = normalizeRut(RUT_RAW)
  if (!validateRut(rut)) {
    throw new Error(`RUT inválido: ${RUT_RAW}`)
  }

  const hash = await bcrypt.hash(PASSWORD_TEMP, 12)

  await prisma.usuario.upsert({
    where: { rut },
    create: {
      nombre: NOMBRE,
      rut,
      email: EMAIL,
      passwordHash: hash,
      activo: true,
    },
    update: {
      nombre: NOMBRE,
      email: EMAIL,
      passwordHash: hash,
      activo: true,
    },
  })

  console.log('Usuario creado.')
  console.log('  Nombre:', NOMBRE)
  console.log('  RUT:', rut)
  console.log('  Correo:', EMAIL)
  console.log('  Contraseña temporal:', PASSWORD_TEMP)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
