/** Serializa resultados Prisma (BigInt, Decimal) para props de cliente. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON round-trip pierde tipos Prisma
export function toPlain(data: unknown): any {
  return JSON.parse(
    JSON.stringify(data, (_, v) => {
      if (typeof v === 'bigint') return v.toString()
      if (v != null && typeof v === 'object' && typeof (v as { toString?: () => string }).toString === 'function') {
        const ctor = (v as object).constructor?.name
        if (ctor === 'Decimal' || ctor === 'PrismaDecimal') return (v as { toString: () => string }).toString()
      }
      return v
    })
  )
}
