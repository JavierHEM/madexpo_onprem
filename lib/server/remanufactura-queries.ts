import type { Prisma } from '@prisma/client'

/** Consumo: movimiento consumo o legado solo entradas QR (movimiento por defecto mal asignado). */
export function whereRemanufacturaConsumoSector(sector: number): Prisma.RemanufacturaWhereInput {
  return {
    sector,
    OR: [
      { movimiento: 'consumo' },
      {
        movimiento: 'produccion',
        entradas: { some: {} },
        detalles: { none: {} },
      },
    ],
  }
}

export function whereRemanufacturaProduccionSector(sector: number): Prisma.RemanufacturaWhereInput {
  return {
    sector,
    movimiento: 'produccion',
    detalles: { some: {} },
  }
}
