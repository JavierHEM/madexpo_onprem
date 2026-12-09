import { prisma } from '@/lib/prisma'
import { getLocalDateISO } from '@/lib/date'
import { SALIDA_DOC_ESTADO } from '@/lib/salida-constants'
import { getAserrioProduccionKPIs } from '@/lib/server/aserrio-kpis'
import { getReaserrioProduccionKPIs } from '@/lib/server/reaserrio-kpis'
import { getCamaraSecadoProduccionKPIs } from '@/lib/server/camara-secado-kpis'
import { getRemanufacturaProduccionKPIs } from '@/lib/server/remanufactura-kpis'
import { getDescortezadoKPIs } from '@/lib/server/descortezado-kpis'
import { getRecepcionKPIs } from '@/lib/server/recepcion-kpis'

/** KPIs del día por sector + paquetes dados de salida (documentos confirmados). */
export async function getDashboardResumenHoy() {
  const todayStr = getLocalDateISO()
  const dayStart = new Date(`${todayStr}T00:00:00`)
  const dayEnd = new Date(`${todayStr}T23:59:59.999`)

  const [
    aserrio,
    reaserrio,
    camara,
    rem1,
    rem2,
    desc,
    recep,
    paquetesSalida,
    inventarioFilas,
    ultimas,
  ] = await Promise.all([
    getAserrioProduccionKPIs(),
    getReaserrioProduccionKPIs(),
    getCamaraSecadoProduccionKPIs(),
    getRemanufacturaProduccionKPIs(1),
    getRemanufacturaProduccionKPIs(2),
    getDescortezadoKPIs(),
    getRecepcionKPIs(),
    prisma.salidaDocumentoLinea.count({
      where: {
        documento: {
          estado: SALIDA_DOC_ESTADO.confirmada,
          fechaHora: { gte: dayStart, lte: dayEnd },
        },
      },
    }),
    prisma.inventario.count(),
    prisma.recepcion.findMany({
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: 5,
      select: {
        id: true,
        numeroGuia: true,
        fecha: true,
        proveedor: { select: { nombre: true } },
        detalles: { select: { mts3: true } },
      },
    }),
  ])

  return {
    recepcionM3: recep.m3JasDia,
    descortezadoM3: desc.cantidadM3Dia,
    aserrioM3: aserrio.cantidadM3Dia,
    aserrioRegistros: aserrio.cantidadDia,
    reaserrioM3: reaserrio.cantidadM3Dia,
    camaraSalidasM3: camara.m3Dia,
    camaraSalidasCantidad: camara.salidasDia,
    remanufacturaM3: rem1.m3Dia + rem2.m3Dia,
    paquetesSalidaHoy: paquetesSalida,
    inventarioFilas,
    // Mes en curso, por proceso (mismas fuentes que las pantallas de cada proceso)
    mes: {
      recepcionM3: recep.m3JasMes,
      recepcionRechazoM3: recep.m3RechazoMes,
      descortezadoM3: desc.cantidadM3Mes,
      aserrioM3: aserrio.cantidadM3Mes,
      reaserrioM3: reaserrio.cantidadM3Mes,
      camaraSalidasM3: camara.m3Mes,
      remanufacturaM3: rem1.m3Mes + rem2.m3Mes,
    },
    ultimasRecepciones: ultimas.map((r) => ({
      id: r.id,
      numeroGuia: r.numeroGuia,
      fecha: r.fecha.toISOString(),
      proveedor: r.proveedor?.nombre ?? '—',
      m3Jas: r.detalles.reduce((a, d) => a + parseFloat(d.mts3.toString()), 0),
    })),
  }
}
