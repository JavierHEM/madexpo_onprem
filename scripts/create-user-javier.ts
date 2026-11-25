/**
 * Crea o actualiza un usuario a partir de variables de entorno (sin valores hardcodeados).
 * Ejecutar: NEW_USER_NOMBRE=... NEW_USER_RUT=... NEW_USER_EMAIL=... NEW_USER_PASSWORD=... pnpm db:create-user-javier
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { normalizeRut, validateRut } from '../lib/rut'

const prisma = new PrismaClient()

function requireEnv(name: string): string {
  const v = process.env[name]?.trim()
  if (!v) {
    throw new Error(
      `Falta la variable de entorno ${name}. Defina NEW_USER_NOMBRE, NEW_USER_RUT, NEW_USER_EMAIL y NEW_USER_PASSWORD (ver .env.example).`
    )
  }
  return v
}

async function main() {
  const NOMBRE = requireEnv('NEW_USER_NOMBRE')
  const RUT_RAW = requireEnv('NEW_USER_RUT')
  const EMAIL = requireEnv('NEW_USER_EMAIL')
  const PASSWORD_TEMP = requireEnv('NEW_USER_PASSWORD')
  if (PASSWORD_TEMP.length < 8) {
    throw new Error('NEW_USER_PASSWORD debe tener al menos 8 caracteres.')
  }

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
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
